// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Sprawdza logikę ".write"/".read" z database.rules.json bez emulatora: wyrażenia reguł wykonujemy
 * wprost na małym modelu RuleDataSnapshot. Obejmuje tylko składnię używaną w tym pliku.
 */
type Node = any;
type Auth = { uid: string; token: { email: string } } | null;
const { rules } = JSON.parse(readFileSync('database.rules.json', 'utf8')) as { rules: Node };

const split = (path: string) => path.split('/').filter(Boolean);
const at = (tree: Node, keys: string[]) => keys.reduce((node, key) => node?.[key], tree) ?? null;
const snapshot = (value: Node) => ({
  val: () => value,
  exists: () => value !== null && value !== undefined,
  child: (path: string): Node => snapshot(at(value, split(path))),
});

function withChange(tree: Node, keys: string[], value: Node): Node {
  if (keys.length === 0) return value;
  const next = { ...(tree ?? {}) };
  const child = withChange(next[keys[0]], keys.slice(1), value);
  if (child === null) delete next[keys[0]];
  else next[keys[0]] = child;
  return Object.keys(next).length ? next : null;
}

/** Jak w Firebase: prawo nadane wyżej w drzewie obowiązuje też niżej. */
function allowed(kind: '.read' | '.write', db: Node, auth: Auth, path: string, value: Node = null): boolean {
  const keys = split(path);
  const after = kind === '.write' ? withChange(db, keys, value) : db;
  const variables: Record<string, string> = {};
  let rule = rules;
  for (let depth = 0; depth <= keys.length && rule; depth++) {
    const expression = rule[kind];
    if (expression) {
      const scope = {
        auth,
        root: snapshot(db),
        data: snapshot(at(db, keys.slice(0, depth))),
        newData: snapshot(at(after, keys.slice(0, depth))),
        ...variables,
      };
      if (new Function(...Object.keys(scope), `return (${expression});`)(...Object.values(scope)) === true) return true;
    }
    const wildcard = Object.keys(rule).find((key) => key.startsWith('$'));
    if (wildcard && !(keys[depth] in rule)) variables[wildcard] = keys[depth];
    rule = rule[keys[depth]] ?? (wildcard && rule[wildcard]);
  }
  return false;
}

const user = (uid: string): Auth => ({ uid, token: { email: `${uid}@example.com` } });
const record = (uid: string, role: string) => ({ email: `${uid}@example.com`, role });
const db = { users: { boss: record('boss', 'admin'), guest1: record('guest1', 'guest'), editor1: record('editor1', 'editor') } };
const canWrite = (auth: Auth, path: string, value: Node) => allowed('.write', db, auth, path, value);

describe('reguły bazy: role użytkowników', () => {
  it('nowa osoba może założyć tylko własny wpis gościa', () => {
    expect(canWrite(user('new1'), 'users/new1', record('new1', 'guest'))).toBe(true);
    for (const role of ['admin', 'editor', 'Guest', '']) expect(canWrite(user('new1'), 'users/new1', record('new1', role))).toBe(false);
    expect(canWrite(user('new1'), 'users/new1', { email: 'new1@example.com' })).toBe(false);
    expect(canWrite(user('new1'), 'users/new2', record('new2', 'guest'))).toBe(false);
    expect(canWrite(null, 'users/new1', record('new1', 'guest'))).toBe(false);
  });

  it('nie można podszyć się pod cudzy adres e-mail', () => {
    expect(canWrite(user('new1'), 'users/new1', { email: 'boss@example.com', role: 'guest' })).toBe(false);
  });

  it('nikt poza administratorem nie zmieni ani nie usunie istniejącego wpisu', () => {
    for (const uid of ['guest1', 'editor1']) {
      expect(canWrite(user(uid), `users/${uid}/role`, 'admin')).toBe(false);
      expect(canWrite(user(uid), `users/${uid}`, record(uid, 'admin'))).toBe(false);
      expect(canWrite(user(uid), `users/${uid}`, record(uid, 'guest'))).toBe(false);
      expect(canWrite(user(uid), `users/${uid}`, null)).toBe(false);
      expect(canWrite(user(uid), 'users/boss/role', 'guest')).toBe(false);
      expect(canWrite(user(uid), 'users', { [uid]: record(uid, 'admin') })).toBe(false);
    }
  });

  it('bez wpisu nie da się ustawić samej roli', () => {
    for (const role of ['admin', 'editor', 'guest']) expect(canWrite(user('new1'), 'users/new1/role', role)).toBe(false);
  });

  it('pierwsze konto w pustej bazie też nie zostaje samo administratorem', () => {
    expect(allowed('.write', {}, user('new1'), 'users/new1', record('new1', 'admin'))).toBe(false);
  });

  it('administrator nadal zmienia role i widzi listę, a użytkownik czyta tylko siebie', () => {
    for (const role of ['admin', 'editor', 'guest']) expect(canWrite(user('boss'), 'users/guest1/role', role)).toBe(true);
    expect(allowed('.read', db, user('boss'), 'users')).toBe(true);
    expect(allowed('.read', db, user('guest1'), 'users')).toBe(false);
    expect(allowed('.read', db, user('guest1'), 'users/guest1/role')).toBe(true);
    expect(allowed('.read', db, user('guest1'), 'users/boss')).toBe(false);
  });

  it('klucza Muse nie czyta nikt z przeglądarki', () => {
    for (const uid of ['boss', 'guest1']) expect(allowed('.read', db, user(uid), 'museConnector')).toBe(false);
    expect(canWrite(user('guest1'), 'museConnector', { keyHash: 'x' })).toBe(false);
  });
});

describe('reguły bazy: kto może zmieniać dane', () => {
  const STAFF_NODES = ['employees', 'cars', 'employeeNotes', 'absences', 'recruitment', 'transfery', 'notes', 'emailTemplates', 'emailLogs', 'auditLog'];
  const ADMIN_NODES = ['config', 'configPrivate', 'orders', 'absenceRecords', 'circulationCards', 'fingerprintAppointments', 'clothingIssuances', 'planowanePrzyjecia', 'potrzebyObsady', 'komentarzeZapotrzebowania', 'notifications', 'statisticsHistory', 'museConnector'];
  const data = { ...db, ...Object.fromEntries([...STAFF_NODES, ...ADMIN_NODES].map((node) => [node, { x1: { a: 1 } }])) };
  /** Dodanie, zmiana pola, usunięcie wpisu i wyczyszczenie całej kolekcji. */
  const attempts = (auth: Auth, node: string) => [
    allowed('.write', data, auth, `${node}/x2`, { a: 1 }),
    allowed('.write', data, auth, `${node}/x1/a`, 2),
    allowed('.write', data, auth, `${node}/x1`, null),
    allowed('.write', data, auth, node, null),
  ];

  it('gość, konto bez wpisu i niezalogowany nie zmienią niczego', () => {
    for (const auth of [user('guest1'), user('bez-wpisu'), null])
      for (const node of [...STAFF_NODES, ...ADMIN_NODES]) expect([node, attempts(auth, node)]).toEqual([node, [false, false, false, false]]);
  });

  it('redaktor zachowuje dotychczasowe uprawnienia, a administrator może wszystko', () => {
    for (const node of STAFF_NODES) expect([node, attempts(user('editor1'), node)]).toEqual([node, [true, true, true, true]]);
    for (const node of ADMIN_NODES) expect([node, attempts(user('editor1'), node)]).toEqual([node, [false, false, false, false]]);
    for (const node of [...STAFF_NODES, ...ADMIN_NODES]) expect([node, attempts(user('boss'), node)]).toEqual([node, [true, true, true, true]]);
  });

  it('gość i konto bez wpisu nie odczytają żadnych danych, redaktor nadal czyta wszystko poza ustawieniami administratora', () => {
    const readable = (auth: Auth, node: string) => [allowed('.read', data, auth, node), allowed('.read', data, auth, `${node}/x1`)];
    for (const auth of [user('guest1'), user('bez-wpisu'), null]) {
      for (const node of [...STAFF_NODES, ...ADMIN_NODES]) expect([node, readable(auth, node)]).toEqual([node, [false, false]]);
      expect(allowed('.read', data, auth, '')).toBe(false);
    }
    const adminOnly = ['configPrivate', 'auditLog'];
    for (const node of [...STAFF_NODES, ...ADMIN_NODES].filter((name) => name !== 'museConnector')) {
      expect([node, readable(user('editor1'), node)]).toEqual([node, Array(2).fill(!adminOnly.includes(node))]);
      expect([node, readable(user('boss'), node)]).toEqual([node, [true, true]]);
    }
  });

  it('każdy zapisuje tylko własny token powiadomień', () => {
    expect(allowed('.write', data, user('guest1'), 'fcmTokens/guest1/t', { a: 1 })).toBe(true);
    expect(allowed('.write', data, user('guest1'), 'fcmTokens/boss/t', { a: 1 })).toBe(false);
  });

  it('żadna kolekcja nie wpuszcza na samo zalogowanie ani na „nie-gość”', () => {
    for (const [node, rule] of Object.entries<Node>(rules)) 
      for (const kind of ['.read', '.write']) if (rule[kind]) expect([node, kind, /'(admin|editor)'/.test(rule[kind])]).toEqual([node, kind, true]);
  });
});
