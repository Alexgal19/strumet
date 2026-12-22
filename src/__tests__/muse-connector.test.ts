// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

type Tree = Record<string, any>;
const state = vi.hoisted(() => ({ db: {} as Record<string, any>, admin: true, next: 1 }));

vi.mock('@/lib/firebase-admin', () => {
  const walk = (path: string) => path.split('/').filter(Boolean);
  const read = (path: string) => walk(path).reduce<any>((node, key) => node?.[key], state.db) ?? null;
  const write = (path: string, value: unknown) => {
    const keys = walk(path);
    const last = keys.pop()!;
    const parent = keys.reduce<any>((node, key) => (node[key] ??= {}), state.db);
    if (value === null) delete parent[last];
    else parent[last] = value;
  };
  const ref = (path: string) => ({
    get: async () => ({ val: () => read(path) }),
    once: async () => ({ val: () => read(path) }),
    set: async (value: unknown) => write(path, value),
    update: async (value: object) => write(path, { ...read(path), ...value }),
    remove: async () => write(path, null),
    push: async (value: unknown) => {
      const key = `new${state.next++}`;
      write(`${path}/${key}`, value);
      return { key };
    },
  });
  const database = () => ({ ref });
  return { adminDb: database, getAdminApp: () => ({ database }) };
});
vi.mock('@/lib/server/verify-admin', () => ({ verifyAdmin: async () => (state.admin ? 'admin-uid' : null) }));

import * as mcp from '@/app/api/muse/mcp/route';
import * as token from '@/app/api/muse/token/route';

const URL_MCP = 'http://localhost/api/muse/mcp';
const request = (method = 'GET') => new Request('http://localhost/api/muse/token', { method });

async function connect(key: string) {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(URL_MCP), {
      requestInit: { headers: { Authorization: `Bearer ${key}` } },
      fetch: async (url, init) => ((init?.method ?? 'GET') === 'POST' ? mcp.POST(new Request(url, init as RequestInit)) : mcp.GET()),
    })
  );
  return async (name: string, args: Tree = {}) => {
    const result = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
    return { error: result.isError === true, raw: result.content[0].text, data: safeJson(result.content[0].text) };
  };
}
const safeJson = (text: string): Tree => { try { return JSON.parse(text); } catch { return {}; } };
const newKey = async () => ((await (await token.POST(request('POST'))).json()) as { key: string }).key;

const worker = (fullName: string, extra: Tree = {}) => ({
  fullName, status: 'aktywny', department: 'Spawalnia', jobTitle: 'Spawacz', manager: 'Lis Adam', hireDate: '2025-01-10',
  cardNumber: 'KARTA-77', legalizationStatus: 'LEGAL-X', nationality: 'NAROD-X', ...extra,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // 23:30 UTC = już następny dzień w Polsce
  vi.setSystemTime(new Date('2026-03-09T23:30:00Z'));
  state.admin = true;
  state.next = 1;
  state.db = {
    users: { 'admin-uid': { email: 'admin@example.com', role: 'admin' } },
    employees: {
      e1: worker('Testowy Jan', { contractEndDate: '2026-03-20' }),
      e2: worker('Testowa Anna'),
      e3: worker('Przykładowski Ołeh'),
      e4: worker('Dawny Piotr', { status: 'zwolniony', terminationDate: '2026-01-05' }),
      e5: worker('Test Ewa'),
    },
    absences: { a1: { employeeId: 'e2', date: '2026-03-10', type: 'sick' }, a2: { employeeId: 'e3', date: '2026-03-09', type: 'vacation' } },
    employeeNotes: {
      n1: { employeeId: 'e1', employeeFullName: 'Testowy Jan', date: '2026-03-01', text: 'Buty', createdAt: '2026-03-01T08:00:00Z' },
      n2: { employeeId: 'e2', employeeFullName: 'Testowa Anna', date: '2026-02-01', text: 'Stare', createdAt: '2026-02-01T08:00:00Z', completed: true },
    },
    potrzebyObsady: { 'Spawalnia___Lis Adam___Spawacz': 6 },
  };
});

describe('klucz konektora Muse', () => {
  it('jest dostępny tylko dla administratora i zapisany wyłącznie jako skrót', async () => {
    state.admin = false;
    for (const call of [token.GET(request()), token.POST(request('POST')), token.DELETE(request('DELETE'))]) expect((await call).status).toBe(401);
    expect(state.db.museConnector).toBeUndefined();

    state.admin = true;
    const key = await newKey();
    expect(JSON.stringify(state.db)).not.toContain(key);
    expect(await (await token.GET(request())).text()).not.toContain(state.db.museConnector.keyHash);
  });

  it('bez ważnego klucza nie wpuszcza, a nowy klucz i odłączenie unieważniają stary', async () => {
    const post = (authorization?: string) =>
      mcp.POST(new Request(URL_MCP, { method: 'POST', body: '{}', headers: authorization ? { authorization } : {} }));
    expect((await post('Bearer cokolwiek')).status).toBe(401);
    const first = await newKey();
    expect((await post()).status).toBe(401);
    expect((await post('Bearer zly')).status).toBe(401);
    expect((await post(`Bearer ${first}`)).status).not.toBe(401);

    const second = await newKey();
    expect((await post(`Bearer ${first}`)).status).toBe(401);
    await token.DELETE(request('DELETE'));
    expect((await post(`Bearer ${second}`)).status).toBe(401);
  });

  it('odrzuca zbyt duże żądanie i zapisuje czas użycia', async () => {
    const key = await newKey();
    const response = await mcp.POST(new Request(URL_MCP, { method: 'POST', body: 'x'.repeat(65_000), headers: { authorization: `Bearer ${key}` } }));
    expect(response.status).toBe(413);
    await connect(key);
    expect(state.db.museConnector.lastUsedAt).toBe('2026-03-09T23:30:00.000Z');
  });
});

describe('narzędzia Muse', () => {
  it('przegląd dnia liczy „dziś” według czasu polskiego i nie ujawnia danych wrażliwych', async () => {
    const call = await connect(await newKey());
    const { data, raw } = await call('przeglad_dnia');
    expect(data.dzien).toBe('10.03.2026');
    expect(data.nieobecni_dzis.pozycje.map((p: Tree) => p.pracownik)).toEqual(['Testowa Anna']);
    expect(data.otwarte_uwagi.pozycje.map((n: Tree) => n.tresc)).toEqual(['Buty']);
    expect(data.konczace_sie_umowy.pozycje).toMatchObject([{ pracownik: 'Testowy Jan', umowa_do: '20.03.2026' }]);
    expect(data.braki_w_obsadzie.lacznie_osob).toBe(2);
    for (const secret of ['KARTA-77', 'LEGAL-X', 'NAROD-X', 'sick', 'L4']) expect(raw).not.toContain(secret);
  });

  it('uwagę zapisuje dopiero po potwierdzeniu i tylko raz', async () => {
    const call = await connect(await newKey());
    const args = { pracownik: 'przykladowski', tresc: 'Ma przynieść orzeczenie' };
    expect((await call('dodaj_uwage', args)).data).toMatchObject({ zapisano: false, wymaga_potwierdzenia: true, uwaga: { pracownik: 'Przykładowski Ołeh' } });
    expect(Object.keys(state.db.employeeNotes)).toHaveLength(2);

    const saved = (await call('dodaj_uwage', { ...args, potwierdzone: true })).data;
    expect(state.db.employeeNotes[saved.id_uwagi]).toEqual({
      employeeId: 'e3', employeeFullName: 'Przykładowski Ołeh', date: '2026-03-10', text: 'Ma przynieść orzeczenie', createdAt: '2026-03-09T23:30:00.000Z',
    });
    expect((await call('dodaj_uwage', { ...args, potwierdzone: true })).data.juz_bylo).toBe(true);
    expect(Object.keys(state.db.employeeNotes)).toHaveLength(3);
    expect(Object.values<Tree>(state.db.auditLog).filter((entry) => entry.user === 'Muse (asystent)')).toHaveLength(1);
  });

  it('przy kilku pasujących osobach pyta zamiast zgadywać, a pełne słowo wygrywa z fragmentem', async () => {
    const call = await connect(await newKey());
    const many = await call('dodaj_uwage', { pracownik: 'Testow', tresc: 'x', potwierdzone: true });
    expect(many.error).toBe(true);
    expect(many.data.osoby).toHaveLength(2);
    expect((await call('dodaj_uwage', { pracownik: 'Test', tresc: 'x' })).data.uwaga.pracownik).toBe('Test Ewa');
    expect((await call('dodaj_uwage', { pracownik: 'Nieistniejący', tresc: 'x', potwierdzone: true })).error).toBe(true);
    expect(Object.keys(state.db.employeeNotes)).toHaveLength(2);
  });

  it('oznacza uwagę jako wykonaną i potrafi to cofnąć', async () => {
    const call = await connect(await newKey());
    await call('oznacz_uwage', { id_uwagi: 'n1' });
    expect(state.db.employeeNotes.n1.completed).toBeUndefined();
    await call('oznacz_uwage', { id_uwagi: 'n1', potwierdzone: true });
    expect(state.db.employeeNotes.n1).toMatchObject({ completed: true, text: 'Buty' });
    await call('oznacz_uwage', { id_uwagi: 'n1', wykonana: false, potwierdzone: true });
    expect(state.db.employeeNotes.n1).toMatchObject({ completed: false, completedAt: null });
    expect((await call('oznacz_uwage', { id_uwagi: '../users', potwierdzone: true })).error).toBe(true);
  });

  it('oznacza nieobecność tylko na dziś, bez dubli i nie dla zwolnionych', async () => {
    const call = await connect(await newKey());
    await call('oznacz_nieobecnosc_dzis', { pracownik: 'Testowy Jan' });
    expect(Object.keys(state.db.absences)).toHaveLength(2);
    await call('oznacz_nieobecnosc_dzis', { pracownik: 'Testowy Jan', potwierdzone: true });
    expect(Object.values(state.db.absences)).toContainEqual({ employeeId: 'e1', date: '2026-03-10', type: 'unreported' });
    const repeated = await call('oznacz_nieobecnosc_dzis', { pracownik: 'Testowa Anna', potwierdzone: true });
    expect(repeated.data.juz_bylo).toBe(true);
    expect(repeated.raw).not.toMatch(/sick|L4/);
    expect((await call('oznacz_nieobecnosc_dzis', { pracownik: 'Dawny', potwierdzone: true })).error).toBe(true);
    expect(Object.keys(state.db.absences)).toHaveLength(3);
  });
});
