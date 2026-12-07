import { describe, expect, it } from 'vitest';
import { compareWithEnova, nameSimilarity, parseEnovaSheets, type EnovaPerson, type StrumetPerson } from './enova-compare';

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

  it('pairs duplicates one to one', () => {
    const rows = compareWithEnova([e('Kowalski Jan'), e('Kowalski Jan')], [s('1', 'Kowalski Jan')]);
    expect(rows.filter(r => r.kind === 'exact')).toHaveLength(1);
    expect(rows.filter(r => r.kind === 'onlyEnova')).toHaveLength(1);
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
