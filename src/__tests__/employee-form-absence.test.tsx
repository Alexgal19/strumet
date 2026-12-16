import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { format } from 'date-fns';
import type { Employee, Absence, AllConfig } from '@/lib/types';

const addAbsence = vi.fn().mockResolvedValue(undefined);
const updateAbsenceType = vi.fn().mockResolvedValue(undefined);
const deleteAbsence = vi.fn().mockResolvedValue(undefined);
let mockAbsences: Absence[] = [];

vi.mock('@/context/app-context', () => ({
  useAppContext: () => ({ absences: mockAbsences, addAbsence, updateAbsenceType, deleteAbsence }),
}));

import { EmployeeForm } from '@/components/employee-form';

const employee = { id: 'e1', fullName: 'Kowalski Jan', status: 'aktywny', hireDate: '2026-01-10' } as Employee;
const config = { departments: [], jobTitles: [], managers: [], nationalities: [], clothingItems: [], terminationReasons: [], jobTitleClothingSets: [] } as unknown as AllConfig;
const thisMonthDay15 = format(new Date(), 'yyyy-MM-15');

function openAbsencePopover() {
  render(<EmployeeForm employee={employee} onSave={() => {}} onCancel={() => {}} config={config} />);
  fireEvent.click(screen.getByRole('button', { name: /Nieobecność/ }));
}
const day15 = () => screen.getByRole('gridcell', { name: '15' });

describe('EmployeeForm — wybór typu nieobecności', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAbsences = [];
  });

  it('pokazuje 3 opcje do wyboru', () => {
    openAbsencePopover();
    expect(screen.getByRole('radio', { name: 'Nie zgłosił na czas' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'L4' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Urlop' })).toBeTruthy();
  });

  it('klik w dzień zapisuje nieobecność z wybranym typem', async () => {
    openAbsencePopover();
    fireEvent.click(screen.getByRole('radio', { name: 'L4' }));
    fireEvent.click(day15());
    await waitFor(() => expect(addAbsence).toHaveBeenCalledWith('e1', thisMonthDay15, 'sick'));
  });

  it('domyślnie (bez wyboru) zapisuje „nie zgłosił na czas”', async () => {
    openAbsencePopover();
    fireEvent.click(day15());
    await waitFor(() => expect(addAbsence).toHaveBeenCalledWith('e1', thisMonthDay15, 'unreported'));
  });

  it('klik w dzień z innym typem zmienia typ, a z tym samym usuwa', async () => {
    mockAbsences = [{ id: 'a1', employeeId: 'e1', date: thisMonthDay15, type: 'sick' }];
    openAbsencePopover();
    fireEvent.click(screen.getByRole('radio', { name: 'Urlop' }));
    fireEvent.click(day15());
    await waitFor(() => expect(updateAbsenceType).toHaveBeenCalledWith('a1', 'vacation'));
    expect(addAbsence).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('radio', { name: 'L4' }));
    fireEvent.click(day15());
    await waitFor(() => expect(deleteAbsence).toHaveBeenCalledWith('a1'));
  });

  it('dni nieobecności dostają klasę koloru swojego typu', () => {
    mockAbsences = [
      { id: 'a1', employeeId: 'e1', date: thisMonthDay15, type: 'vacation' },
      { id: 'a2', employeeId: 'e1', date: format(new Date(), 'yyyy-MM-16') },
    ];
    openAbsencePopover();
    expect(day15().className).toContain('absence-blink-vacation');
    expect(screen.getByRole('gridcell', { name: '16' }).className).toContain('absence-blink-unreported');
  });
});
