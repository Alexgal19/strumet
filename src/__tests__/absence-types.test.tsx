import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { getAbsenceType, ABSENCE_TYPE_META } from '@/lib/absence-types';
import { AbsentOverview } from '@/components/absent-overview';
import type { Absence, Employee } from '@/lib/types';
import { format } from 'date-fns';

describe('getAbsenceType', () => {
  it('stare wpisy bez typu to „nie zgłosił na czas”', () => {
    expect(getAbsenceType({})).toBe('unreported');
    expect(getAbsenceType(undefined)).toBe('unreported');
    expect(getAbsenceType({ type: 'cokolwiek' as never })).toBe('unreported');
  });
  it('zna wszystkie trzy typy', () => {
    expect(getAbsenceType({ type: 'sick' })).toBe('sick');
    expect(getAbsenceType({ type: 'vacation' })).toBe('vacation');
    expect(Object.keys(ABSENCE_TYPE_META)).toEqual(['unreported', 'sick', 'vacation']);
  });
});

describe('AbsentOverview — kolory typów nieobecności', () => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const emp = (id: string, fullName: string): Employee =>
    ({ id, fullName, department: 'DZIAŁ_A', jobTitle: 'Spawacz', manager: '', status: 'aktywny' } as Employee);
  const abs = (id: string, employeeId: string, type?: Absence['type']): Absence => ({ id, employeeId, date: today, type });

  it('karta dzisiejszej nieobecności ma kolor i etykietę swojego typu', () => {
    const { container } = render(
      <AbsentOverview
        employees={[emp('1', 'Anna Stara'), emp('2', 'Jan Chory'), emp('3', 'Ewa Urlop')]}
        absences={[abs('a', '1'), abs('b', '2', 'sick'), abs('c', '3', 'vacation')]}
      />
    );
    const cardOf = (name: string) => screen.getByText(name).closest('.absence-blink') as HTMLElement;
    expect(cardOf('Anna Stara').className).toContain('absence-blink-unreported');
    expect(cardOf('Jan Chory').className).toContain('absence-blink-sick');
    expect(cardOf('Ewa Urlop').className).toContain('absence-blink-vacation');
    expect(screen.getByText('L4')).toBeTruthy();
    expect(screen.getByText('Urlop')).toBeTruthy();
    expect(screen.getByText('Nie zgłosił na czas')).toBeTruthy();
    expect(container.querySelectorAll('.absence-blink')).toHaveLength(3);
  });
});
