/**
 * Porównanie pracowników aktywnych w Strumet z plikiem z aplikacji „Raport ENOVA”
 * (wynikowy plik xlsx: arkusze Pracują / Przerwa / Umowa wygasła,
 * kolumna „Nazwisko Imię”).
 *
 * Nazwiska bywają wpisane z literówkami albo w odwrotnej kolejności („Imię Nazwisko”),
 * dlatego dopasowanie idzie etapami:
 *  1. identyczne (bez ogonków i wielkości liter, ta sama kolejność),
 *  2. te same wyrazy w innej kolejności,
 *  3. podobne (pisownia fonetyczna + odległość Levenshteina, kolejność wyrazów bez znaczenia).
 * Pozostali to „tylko w ENOVA” / „tylko w Strumet”.
 */
import { format } from 'date-fns';
import { parseMaybeDate } from '@/lib/date';
import { canonicalizePhonetic, normalizeForSearch } from '@/lib/search';

export type EnovaGroup = 'pracuja' | 'przerwa' | 'umowa' | 'inne';

export interface EnovaPerson {
  name: string;
  group: EnovaGroup;
  sheet: string;
  row: number; // numer wiersza w arkuszu (od 1, jak w Excelu)
  client?: string;
  nationality?: string;
  contractTo?: string; // yyyy-MM-dd
  breakFrom?: string; // yyyy-MM-dd
  breakTo?: string; // yyyy-MM-dd
}

export interface StrumetPerson {
  id: string;
  fullName: string;
  department?: string;
  nationality?: string;
  contractEndDate?: string;
}

export type MatchKind = 'exact' | 'reversed' | 'similar' | 'onlyEnova' | 'onlyStrumet';

export interface CompareRow {
  kind: MatchKind;
  enova?: EnovaPerson;
  strumet?: StrumetPerson;
  /** Podobieństwo nazwisk 0–1 (dla 'similar' i podpowiedzi). */
  score?: number;
  /** Dla 'onlyEnova': najbliższy niedopasowany aktywny pracownik (podpowiedź, poniżej progu). */
  suggestion?: { person: StrumetPerson; score: number };
  /** Dla 'onlyEnova': osoba o tym nazwisku jest w Strumet wśród zwolnionych. */
  terminated?: StrumetPerson;
  /** Data „Umowa do” w ENOVA różni się od tej w Strumet (obie wypełnione). */
  contractDiffers?: boolean;
}

/** Próg uznania dwóch nazwisk za tę samą osobę (z literówką). */
export const SIMILAR_THRESHOLD = 0.8;
/** Próg pokazania podpowiedzi „może to…” przy osobach bez pary. */
export const SUGGEST_THRESHOLD = 0.6;

// ------------------------------------------------------------------ nazwiska

const plainTokens = (name: string) =>
  normalizeForSearch(name)
    .replace(/[^a-zЀ-ӿ]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

const phoneticTokens = (name: string) =>
  canonicalizePhonetic(name)
    .replace(/[^a-z]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

const ratio = (a: string, b: string) => {
  const len = Math.max(a.length, b.length);
  return len === 0 ? 1 : 1 - levenshtein(a, b) / len;
};

/**
 * Podobieństwo dwóch imion i nazwisk (0–1), niezależne od kolejności wyrazów.
 * Wyrazy łączone są w pary zachłannie (najpodobniejsze najpierw); dodatkowy wyraz
 * (np. drugie imię) obniża wynik tylko lekko.
 */
export function nameSimilarity(a: string, b: string): number {
  const ta = phoneticTokens(a);
  const tb = phoneticTokens(b);
  if (!ta.length || !tb.length) return 0;

  const pairs: { i: number; j: number; s: number }[] = [];
  ta.forEach((x, i) => tb.forEach((y, j) => pairs.push({ i, j, s: ratio(x, y) })));
  pairs.sort((p, q) => q.s - p.s);
  const usedA = new Set<number>();
  const usedB = new Set<number>();
  let sum = 0;
  let weight = 0;
  for (const p of pairs) {
    if (usedA.has(p.i) || usedB.has(p.j)) continue;
    usedA.add(p.i);
    usedB.add(p.j);
    const w = Math.max(ta[p.i].length, tb[p.j].length);
    sum += p.s * w;
    weight += w;
  }
  const tokenScore = weight ? sum / weight : 0;
  const extra = Math.abs(ta.length - tb.length);
  const tokenScoreAdj = tokenScore * Math.pow(0.95, extra);

  // Sklejone wyrazy (posortowane) – łapie rozbicie/sklejenie nazwiska („Van Dam” / „Vandam”).
  const joined = ratio([...ta].sort().join(''), [...tb].sort().join(''));
  return Math.max(tokenScoreAdj, joined * 0.95);
}

const keyExact = (name: string) => plainTokens(name).join(' ');
const keySorted = (name: string) => [...plainTokens(name)].sort().join(' ');

// ------------------------------------------------------------------ plik ENOVA

const normHeader = (v: unknown) => normalizeForSearch(String(v ?? '')).replace(/\s+/g, ' ').trim();
const hasValue = (v: unknown) => v !== null && v !== undefined && String(v).trim() !== '';

function toIsoDate(v: unknown): string | undefined {
  if (!hasValue(v)) return undefined;
  // xlsx z cellDates potrafi dać północ minus kilka sekund – przesuwamy na południe.
  const input = v instanceof Date ? new Date(v.getTime() + 12 * 3600 * 1000) : (v as string | number);
  const d = parseMaybeDate(input);
  return d ? format(d, 'yyyy-MM-dd') : undefined;
}

function groupOfSheet(sheet: string): EnovaGroup {
  const s = normHeader(sheet);
  if (s.includes('pracuj')) return 'pracuja';
  if (s.includes('przerw')) return 'przerwa';
  if (s.includes('umowa') || s.includes('wygas')) return 'umowa';
  return 'inne';
}

/**
 * Czyta osoby ze wszystkich arkuszy (wiersze jako tablice wartości, jak XLSX sheet_to_json z header:1).
 * Nagłówek: pierwszy wiersz (w pierwszych 30), w którym jest kolumna z „nazwisko”.
 */
export function parseEnovaSheets(sheets: { name: string; rows: unknown[][] }[]): EnovaPerson[] {
  const people: EnovaPerson[] = [];
  for (const { name: sheet, rows } of sheets) {
    const headerIdx = rows
      .slice(0, 30)
      .findIndex(r => (r ?? []).some(c => normHeader(c).includes('nazwisko')));
    if (headerIdx < 0) continue;
    const header = (rows[headerIdx] ?? []).map(normHeader);
    const col = (pred: (h: string) => boolean) => header.findIndex(pred);
    const cName = col(h => h.includes('nazwisko'));
    const cClient = col(h => h.includes('zaklad') || h.includes('klient'));
    const cNat = col(h => h.includes('obywatel') || h.includes('narodow'));
    const cContract = col(h => h === 'umowa do');
    const cBreakFrom = col(h => h === 'przerwa od');
    const cBreakTo = col(h => h === 'przerwa do');
    const group = groupOfSheet(sheet);

    for (let i = headerIdx + 1; i < rows.length; i++) {
      const r = rows[i] ?? [];
      const name = String(r[cName] ?? '').replace(/\s+/g, ' ').trim();
      if (!name || normHeader(name) === 'brak danych') continue;
      const str = (c: number) => (c >= 0 && hasValue(r[c]) ? String(r[c]).trim() : undefined);
      people.push({
        name,
        group,
        sheet,
        row: i + 1,
        client: str(cClient),
        nationality: str(cNat),
        contractTo: cContract >= 0 ? toIsoDate(r[cContract]) : undefined,
        breakFrom: cBreakFrom >= 0 ? toIsoDate(r[cBreakFrom]) : undefined,
        breakTo: cBreakTo >= 0 ? toIsoDate(r[cBreakTo]) : undefined,
      });
    }
  }
  return people;
}

// ------------------------------------------------------------------ porównanie

export function compareWithEnova(
  enova: EnovaPerson[],
  active: StrumetPerson[],
  terminated: StrumetPerson[] = []
): CompareRow[] {
  const rows: CompareRow[] = [];
  const freeE = new Set(enova.map((_, i) => i));
  const freeS = new Set(active.map((_, i) => i));

  const pair = (ei: number, si: number, kind: MatchKind, score?: number) => {
    freeE.delete(ei);
    freeS.delete(si);
    const e = enova[ei];
    const s = active[si];
    const sContract = toIsoDate(s.contractEndDate);
    rows.push({
      kind,
      enova: e,
      strumet: s,
      score,
      contractDiffers: !!(e.contractTo && sContract && e.contractTo !== sContract),
    });
  };

  // Etapy 1 i 2: dopasowanie po kluczu (duplikaty nazwisk zużywane po kolei).
  const byKey = (keyFn: (n: string) => string, kind: MatchKind) => {
    const index = new Map<string, number[]>();
    [...freeS].forEach(si => {
      const k = keyFn(active[si].fullName);
      if (!k) return;
      index.set(k, [...(index.get(k) ?? []), si]);
    });
    [...freeE].forEach(ei => {
      const list = index.get(keyFn(enova[ei].name));
      const si = list?.shift();
      if (si !== undefined) pair(ei, si, kind, 1);
    });
  };
  byKey(keyExact, 'exact');
  byKey(keySorted, 'reversed');

  // Etap 3: podobne – zachłannie od najlepszych par.
  const candidates: { ei: number; si: number; s: number }[] = [];
  freeE.forEach(ei =>
    freeS.forEach(si => {
      const s = nameSimilarity(enova[ei].name, active[si].fullName);
      if (s >= SUGGEST_THRESHOLD) candidates.push({ ei, si, s });
    })
  );
  candidates.sort((a, b) => b.s - a.s);
  for (const c of candidates) {
    if (c.s < SIMILAR_THRESHOLD) break;
    if (freeE.has(c.ei) && freeS.has(c.si)) pair(c.ei, c.si, 'similar', c.s);
  }

  // Bez pary w ENOVA: podpowiedź + sprawdzenie wśród zwolnionych.
  freeE.forEach(ei => {
    const e = enova[ei];
    const best = candidates.find(c => c.ei === ei && freeS.has(c.si));
    let terminatedMatch: StrumetPerson | undefined;
    let bestT = 0;
    terminated.forEach(t => {
      const s = nameSimilarity(e.name, t.fullName);
      if (s >= SIMILAR_THRESHOLD && s > bestT) {
        bestT = s;
        terminatedMatch = t;
      }
    });
    rows.push({
      kind: 'onlyEnova',
      enova: e,
      suggestion: best ? { person: active[best.si], score: best.s } : undefined,
      terminated: terminatedMatch,
    });
  });

  freeS.forEach(si => rows.push({ kind: 'onlyStrumet', strumet: active[si] }));

  const ORDER: MatchKind[] = ['onlyEnova', 'onlyStrumet', 'similar', 'reversed', 'exact'];
  const label = (r: CompareRow) => r.enova?.name ?? r.strumet?.fullName ?? '';
  return rows.sort(
    (a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || label(a).localeCompare(label(b), 'pl')
  );
}
