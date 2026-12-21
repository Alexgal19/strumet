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
 * Kolejny wiersz ENOVA z nazwiskiem osoby już dopasowanej to „powtórzony w ENOVA”.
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

export type MatchKind = 'exact' | 'reversed' | 'similar' | 'duplicate' | 'onlyEnova' | 'onlyStrumet';

export interface CompareRow {
  kind: MatchKind;
  enova?: EnovaPerson;
  strumet?: StrumetPerson;
  /** Podobieństwo nazwisk 0–1 (dla 'similar' i podpowiedzi). */
  score?: number;
  /** Dla 'duplicate': wiersz ENOVA tej samej osoby, który został już dopasowany do `strumet`. */
  duplicateOf?: EnovaPerson;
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

export interface EnovaSheet {
  name: string;
  rows: unknown[][];
}

export interface EnovaSourceEntry extends Omit<EnovaPerson, 'group'> {
  coordinators: string[]; // znormalizowane nazwiska koordynatorów z komórki
}

/** Plik ENOVA wczytany do porównania. */
export type EnovaWorkbook =
  | { kind: 'report'; people: EnovaPerson[] }
  | {
      kind: 'source';
      sheet: string;
      week: number;
      reportDate: string; // yyyy-MM-dd
      /** Koordynatorzy (pojedynczy w komórce) z ostatniego tygodnia z liczbą osób. */
      coordinators: { name: string; key: string; count: number }[];
      entries: EnovaSourceEntry[]; // wiersze z ostatniego tygodnia
    };

const coordinatorParts = (v: unknown) =>
  String(v ?? '')
    .split(/[,;]/)
    .map(normHeader)
    .filter(Boolean);

const toInt = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isInteger(v)) return v;
  if (typeof v === 'string' && /^\s*\d+\s*$/.test(v)) return Number(v);
  return null;
};

/** Poniedziałek tygodnia ISO (jak date.fromisocalendar(year, week, 1) w Pythonie). */
export function mondayOfIsoWeek(year: number, week: number): string {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday1 = new Date(jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * 86400000);
  return new Date(monday1.getTime() + (week - 1) * 7 * 86400000).toISOString().slice(0, 10);
}

/**
 * Oryginalny plik ENOVA (arkusz z kolumnami „Tydzień”, „Koordynator”, „Umowa Do”) – ta sama logika
 * co w aplikacji Raport ENOVA: ostatni tydzień (MAX), osoby wybranego koordynatora, grupy
 * Przerwa → Umowa wygasła → Pracują. Data raportu = poniedziałek tygodnia ISO N+1.
 */
function readSourceSheet(sheet: EnovaSheet): EnovaWorkbook | null {
  const { rows } = sheet;
  const headerIdx = rows.slice(0, 30).findIndex(r => {
    const keys = (r ?? []).map(normHeader);
    return keys.includes('tydzien') && keys.includes('umowa do');
  });
  if (headerIdx < 0) return null;
  const header = (rows[headerIdx] ?? []).map(normHeader);
  const col = (pred: (h: string) => boolean) => header.findIndex(pred);
  const cWeek = col(h => h === 'tydzien');
  const cCoord = col(h => h.includes('koord') || h.includes('coord'));
  const cName = col(h => h.includes('nazwisko') || h.includes('imie'));
  if (cCoord < 0 || cName < 0) return null;
  const cClient = col(h => h.includes('zaklad') || h.includes('klient'));
  const cNat = col(h => h.includes('obywatel') || h.includes('narodow'));
  const cContract = col(h => h === 'umowa do');
  const cBreakFrom = col(h => h === 'przerwa od');
  const cBreakTo = col(h => h === 'przerwa do');

  const data = rows
    .map((r, i) => ({ r: r ?? [], row: i + 1 }))
    .slice(headerIdx + 1)
    .filter(({ r }) => r.some(hasValue));
  // reduce zamiast Math.max(...): plik ENOVA ma dziesiątki tysięcy wierszy (limit stosu).
  const week = data.reduce((max, { r }) => Math.max(max, toInt(r[cWeek]) ?? -1), -1);
  if (week < 0) return null;
  const yearMatch = /\d{4}/.exec(sheet.name);
  const year = yearMatch ? Number(yearMatch[0]) : new Date().getFullYear();

  const counts = new Map<string, { name: string; key: string; count: number }>();
  const entries: EnovaSourceEntry[] = [];
  data
    .filter(({ r }) => toInt(r[cWeek]) === week)
    .forEach(({ r, row }) => {
      const coordinators = coordinatorParts(r[cCoord]);
      if (coordinators.length === 1) {
        const c = counts.get(coordinators[0]) ?? { name: String(r[cCoord]).trim(), key: coordinators[0], count: 0 };
        c.count++;
        counts.set(coordinators[0], c);
      }
      const name = String(r[cName] ?? '').replace(/\s+/g, ' ').trim();
      if (!name) return;
      const str = (c: number) => (c >= 0 && hasValue(r[c]) ? String(r[c]).trim() : undefined);
      entries.push({
        name,
        sheet: sheet.name,
        row,
        coordinators,
        client: str(cClient),
        nationality: str(cNat),
        contractTo: toIsoDate(r[cContract]),
        // „Przerwa” liczy się po samej obecności wartości (jak w Raport ENOVA), także gdy to nie data.
        breakFrom: cBreakFrom >= 0 ? (toIsoDate(r[cBreakFrom]) ?? str(cBreakFrom)) : undefined,
        breakTo: cBreakTo >= 0 ? (toIsoDate(r[cBreakTo]) ?? str(cBreakTo)) : undefined,
      });
    });

  return {
    kind: 'source',
    sheet: sheet.name,
    week,
    reportDate: mondayOfIsoWeek(year, week + 1),
    coordinators: [...counts.values()].sort((a, b) => a.name.localeCompare(b.name, 'pl')),
    entries,
  };
}

/** Rozpoznaje plik: oryginalny ENOVA (z koordynatorami) albo wynik aplikacji Raport ENOVA. */
export function readEnovaWorkbook(sheets: EnovaSheet[]): EnovaWorkbook {
  // Wynik Raport ENOVA ma arkusze Pracują / Przerwa / Umowa wygasła (i też kolumnę Koordynator).
  if (sheets.some(s => groupOfSheet(s.name) !== 'inne')) {
    return { kind: 'report', people: parseEnovaSheets(sheets) };
  }
  for (const sheet of sheets) {
    const source = readSourceSheet(sheet);
    if (source) return source;
  }
  return { kind: 'report', people: parseEnovaSheets(sheets) };
}

/** Osoby z pliku do porównania; dla oryginalnego pliku – tylko wybrany koordynator (dokładnie, sam w komórce). */
export function enovaPeople(wb: EnovaWorkbook, coordinatorKey?: string): EnovaPerson[] {
  if (wb.kind === 'report') return wb.people;
  if (!coordinatorKey) return [];
  return wb.entries
    .filter(e => e.coordinators.length === 1 && e.coordinators[0] === coordinatorKey)
    .map((e): EnovaPerson => ({
      name: e.name,
      sheet: e.sheet,
      row: e.row,
      client: e.client,
      nationality: e.nationality,
      contractTo: e.contractTo,
      breakFrom: e.breakFrom,
      breakTo: e.breakTo,
      group:
        e.breakFrom || e.breakTo
          ? 'przerwa'
          : e.contractTo && e.contractTo < wb.reportDate
            ? 'umowa'
            : 'pracuja',
    }));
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
  // Gdy osoba ma w ENOVA kilka wierszy, parę dostaje najbardziej aktualny:
  // pracująca przed przerwą i wygasłą umową, potem najpóźniejsza „Umowa do”.
  const GROUP_RANK: Record<EnovaGroup, number> = { pracuja: 0, inne: 1, przerwa: 2, umowa: 3 };
  const freeE = new Set(
    enova
      .map((_, i) => i)
      .sort(
        (a, b) =>
          GROUP_RANK[enova[a].group] - GROUP_RANK[enova[b].group] ||
          (enova[b].contractTo ?? '').localeCompare(enova[a].contractTo ?? '')
      )
  );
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

  // Powtórzone wiersze: to samo nazwisko co w wierszu ENOVA, który już ma parę.
  const matched = new Map<string, CompareRow>();
  rows.forEach(r => {
    if (r.enova) matched.set(keySorted(r.enova.name), r);
  });
  [...freeE].forEach(ei => {
    const key = keySorted(enova[ei].name);
    const first = key ? matched.get(key) : undefined;
    if (!first) return;
    freeE.delete(ei);
    rows.push({ kind: 'duplicate', enova: enova[ei], strumet: first.strumet, duplicateOf: first.enova });
  });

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

  const ORDER: MatchKind[] = ['onlyEnova', 'onlyStrumet', 'duplicate', 'similar', 'reversed', 'exact'];
  const label = (r: CompareRow) => r.enova?.name ?? r.strumet?.fullName ?? '';
  return rows.sort(
    (a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || label(a).localeCompare(label(b), 'pl')
  );
}
