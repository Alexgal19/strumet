import { describe, expect, it } from 'vitest';
import {
  compareWithEnova, enovaPeople, mondayOfIsoWeek, nameSimilarity, parseEnovaSheets, readEnovaWorkbook,
  type EnovaPerson, type StrumetPerson,
} from './enova-compare';

const e = (name: string, extra: Partial<EnovaPerson> = {}): EnovaPerson => ({
  name, group: 'pracuja', sheet: 'Pracują', row: 7, ...extra,
});
const s = (id: string, fullName: string, extra: Partial<StrumetPerson> = {}): StrumetPerson => ({ id, fullName, ...extra });

describe('nameSimilarity', () => {
  it('ignores order, diacritics and case', () => {
    expect(nameSimilarity('Kowalski Jan', 'JAN KOWALSKI')).toBe(1);
    expect(nameSimilarity('Łukasz Żółć', 'Zolc Lukasz')).toBe(1);
  });
  it('tolerates typos and transliteration', () => {
    expect(nameSimilarity('Shevchenko Oleksandr', 'Szewczenko Oleksander')).toBeGreaterThan(0.8);
    expect(nameSimilarity('Kovalenko Vasyl', 'Kowalenko Wasyl')).toBeGreaterThan(0.9);
    expect(nameSimilarity('Bondarenko Iryna', 'Bondarneko Iryna')).toBeGreaterThan(0.8);
  });
  it('keeps different people apart', () => {
    expect(nameSimilarity('Kowalski Jan', 'Nowak Piotr')).toBeLessThan(0.5);
    expect(nameSimilarity('Bondarenko Iryna', 'Bondarenko Oksana')).toBeLessThan(0.8);
  });
});

describe('compareWithEnova', () => {
  it('classifies exact, reversed, similar and unmatched people', () => {
    const rows = compareWithEnova(
      [e('Kowalski Jan'), e('Piotr Nowak'), e('Szewczenko Olha'), e('Tkachenko Petro'), e('Zieliński Adam')],
      [s('1', 'Kowalski Jan'), s('2', 'Nowak Piotr'), s('3', 'Shevchenko Olga'), s('4', 'Wiśniewska Anna')],
      [s('9', 'Zielinski Adam')]
    );
    const kindOf = (name: string) => rows.find(r => r.enova?.name === name || r.strumet?.fullName === name)?.kind;
    expect(kindOf('Kowalski Jan')).toBe('exact');
    expect(kindOf('Piotr Nowak')).toBe('reversed');
    expect(kindOf('Szewczenko Olha')).toBe('similar');
    expect(kindOf('Tkachenko Petro')).toBe('onlyEnova');
    expect(kindOf('Wiśniewska Anna')).toBe('onlyStrumet');
    expect(rows.find(r => r.enova?.name === 'Zieliński Adam')?.terminated?.id).toBe('9');
  });

  it('pairs the current row and marks the older one as a duplicate', () => {
    const rows = compareWithEnova(
      [
        e('Kowalski Jan', { row: 10, group: 'umowa', contractTo: '2026-11-30' }),
        e('Kowalski Jan', { row: 20, contractTo: '2027-05-31' }),
      ],
      [s('1', 'Kowalski Jan', { contractEndDate: '2027-05-31' })]
    );
    expect(rows.find(r => r.kind === 'exact')).toMatchObject({ enova: { row: 20 }, contractDiffers: false });
    expect(rows.find(r => r.kind === 'duplicate')).toMatchObject({ enova: { row: 10 }, duplicateOf: { row: 20 } });
  });

  it('pairs namesakes one to one', () => {
    const rows = compareWithEnova([e('Kowalski Jan'), e('Kowalski Jan')], [s('1', 'Kowalski Jan'), s('2', 'Kowalski Jan')]);
    expect(rows.map(r => r.kind)).toEqual(['exact', 'exact']);
  });

  it('marks a repeated ENOVA row as duplicate, not as missing in Strumet', () => {
    const rows = compareWithEnova([e('Kowalski Jan'), e('Kowalski Jan')], [s('1', 'Kowalski Jan')]);
    expect(rows.filter(r => r.kind === 'exact')).toHaveLength(1);
    expect(rows.filter(r => r.kind === 'onlyEnova')).toHaveLength(0);
    expect(rows.find(r => r.kind === 'duplicate')?.strumet?.id).toBe('1');
  });

  it('flags a different contract end date', () => {
    const rows = compareWithEnova(
      [e('Kowalski Jan', { contractTo: '2026-12-31' })],
      [s('1', 'Kowalski Jan', { contractEndDate: '2026-11-30' })]
    );
    expect(rows[0].contractDiffers).toBe(true);
  });
});

describe('parseEnovaSheets', () => {
  it('reads the report layout (header in row 6, groups from sheet names)', () => {
    const header = ['Tydzień', 'Koordynator', 'Nazwisko Imię', 'Zakład / Klient', 'Obywatelstwo', 'Umowa Od', 'Umowa Do'];
    const top = [['Koordynator: X'], ['Tydzień: 49'], [], [], []];
    const people = parseEnovaSheets([
      { name: 'Pracują', rows: [...top, header, [49, 'X', 'Kowalski Jan', 'Firma', 'Ukraina', null, new Date(2026, 11, 31)]] },
      { name: 'Przerwa', rows: [...top, header, ['Brak danych']] },
      { name: 'Umowa wygasła', rows: [...top, header, [49, 'X', 'Nowak Piotr', 'Firma', 'Polska', null, '01.12.2026']] },
    ]);
    expect(people).toHaveLength(2);
    expect(people[0]).toMatchObject({ name: 'Kowalski Jan', group: 'pracuja', row: 7, contractTo: '2026-12-31', client: 'Firma' });
    expect(people[1]).toMatchObject({ name: 'Nowak Piotr', group: 'umowa', contractTo: '2026-12-01' });
  });
});

describe('readEnovaWorkbook (original ENOVA file)', () => {
  const header = ['Tydzień', 'Koordynator', 'Nazwisko Imię', 'Zakład / Klient', 'Obywatelstwo', 'Umowa Od', 'Umowa Do', 'Przerwa Od', 'Przerwa Do'];
  const rows: unknown[][] = [
    ['Raport'],
    [],
    header,
    [48, 'Koordynator A', 'Stary Tydzien', 'X', 'UA', null, new Date(2026, 11, 31), null, null],
    [49, 'Koordynator A', 'Kowalski Jan', 'X', 'PL', null, new Date(2026, 11, 31), null, null],
    [49, 'Koordynator A', 'Nowak Piotr', 'X', 'PL', null, new Date(2026, 11, 31), new Date(2026, 10, 1), null],
    [49, 'Koordynator A', 'Wygasly Adam', 'X', 'PL', null, new Date(2026, 11, 1), null, null],
    [49, 'Koordynator B', 'Obcy Pracownik', 'X', 'UA', null, null, null, null],
    [49, 'Koordynator A, Koordynator B', 'Wspolny Pracownik', 'X', 'UA', null, null, null, null],
  ];

  it('takes the last week, lists single coordinators and splits into groups', () => {
    const wb = readEnovaWorkbook([{ name: '2026', rows }]);
    expect(wb.kind).toBe('source');
    if (wb.kind !== 'source') return;
    expect(wb.week).toBe(49);
    expect(wb.reportDate).toBe('2026-12-07');
    expect(wb.coordinators.map(c => [c.name, c.count])).toEqual([['Koordynator A', 3], ['Koordynator B', 1]]);

    const people = enovaPeople(wb, wb.coordinators[0].key);
    expect(people.map(p => [p.name, p.group, p.row])).toEqual([
      ['Kowalski Jan', 'pracuja', 5],
      ['Nowak Piotr', 'przerwa', 6],
      ['Wygasly Adam', 'umowa', 7],
    ]);
    expect(enovaPeople(wb)).toEqual([]);
  });

  it('falls back to the report layout', () => {
    const wb = readEnovaWorkbook([{ name: 'Pracują', rows: [[], ['Nazwisko Imię'], ['Kowalski Jan']] }]);
    expect(wb).toEqual({ kind: 'report', people: [expect.objectContaining({ name: 'Kowalski Jan', group: 'pracuja' })] });
  });

  it('computes Monday of an ISO week', () => {
    expect(mondayOfIsoWeek(2026, 50)).toBe('2026-12-07');
    expect(mondayOfIsoWeek(2026, 1)).toBe('2025-12-29');
  });
});
