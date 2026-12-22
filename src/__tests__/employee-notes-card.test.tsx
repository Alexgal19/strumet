import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { EmployeeNotesCard } from '@/components/pulpit/employee-notes-card';
import type { Employee } from '@/lib/types';

type Note = Record<string, unknown>;

const db = vi.hoisted(() => ({
  notes: {} as Record<string, Record<string, unknown>>,
  emit: () => {},
}));

vi.mock('@/lib/firebase', () => ({ getFirebaseServices: () => ({ db: {} }) }));
vi.mock('firebase/database', () => ({
  ref: (_db: unknown, path: string) => path,
  onValue: (_ref: unknown, callback: (snapshot: unknown) => void) => {
    db.emit = () => {
      const entries = Object.entries(db.notes).map(([key, note]) => ({ key, val: () => note }));
      callback({ forEach: (visit: (entry: unknown) => void) => entries.forEach(visit) });
    };
    db.emit();
    return () => {};
  },
  update: async (path: string, changes: Note) => {
    const id = path.split('/')[1];
    db.notes[id] = { ...db.notes[id], ...changes };
    db.emit();
  },
}));

describe('EmployeeNotesCard', () => {
  beforeEach(() => {
    db.notes = {
      a: { employeeId: '1', employeeFullName: 'Anna', date: '2026-12-01', text: 'Pierwsza uwaga', createdAt: '2026-12-01T10:00:00Z' },
      b: { employeeId: '2', employeeFullName: 'Jan', date: '2026-12-10', text: 'Druga uwaga', createdAt: '2026-12-10T10:00:00Z' },
    };
  });

  it('offers only the days that have notes and filters by the chosen ones', () => {
    db.notes.c = { employeeId: '3', employeeFullName: 'Ewa', date: '2026-10-05', text: 'Stara uwaga', completed: true, createdAt: '2026-10-05T10:00:00Z' };
    db.notes.d = { employeeId: '3', employeeFullName: 'Ewa', date: '2026-12-10', text: 'Czwarta uwaga', createdAt: '2026-12-10T09:00:00Z' };
    render(<EmployeeNotesCard employees={[{ id: '1', fullName: 'Anna Nowa' } as Employee]} />);
    expect(screen.getByText('Anna Nowa')).toBeTruthy();
    expect(screen.getByText('Jan')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Filtruj po dacie' }));
    const days = screen.getAllByRole('button', { name: /^\d{2}\.\d{2}\.\d{4} \(\d+\)$/ }).map(button => button.getAttribute('aria-label'));
    expect(days).toEqual(['10.12.2026 (2)', '01.12.2026 (1)', '05.10.2026 (1)']);

    fireEvent.click(screen.getByRole('button', { name: '10.12.2026 (2)' }));
    expect(screen.queryByText('Pierwsza uwaga')).toBeNull();
    expect(screen.getByText('Druga uwaga')).toBeTruthy();
    expect(screen.getByText('Czwarta uwaga')).toBeTruthy();

    // drugi dzień dokłada się do wyboru, także z uwagą wykonaną
    fireEvent.click(screen.getByRole('button', { name: '05.10.2026 (1)' }));
    expect(screen.getByText('Stara uwaga')).toBeTruthy();
    expect(screen.getByText('Druga uwaga')).toBeTruthy();

    // zamknięcie filtra czyści wybór
    fireEvent.click(screen.getByRole('button', { name: 'Filtruj po dacie' }));
    expect(screen.queryByText('Stara uwaga')).toBeNull();
    expect(screen.getByText('Pierwsza uwaga')).toBeTruthy();
  });

  it('selects and clears a whole month', () => {
    db.notes.c = { employeeId: '3', employeeFullName: 'Ewa', date: '2026-10-05', text: 'Stara uwaga', completed: true, createdAt: '2026-10-05T10:00:00Z' };
    render(<EmployeeNotesCard employees={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Filtruj po dacie' }));
    fireEvent.click(screen.getByRole('button', { name: 'październik 2026' }));
    expect(screen.getByText('Stara uwaga')).toBeTruthy();
    expect(screen.queryByText('Druga uwaga')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'październik 2026' }));
    expect(screen.queryByText('Stara uwaga')).toBeNull();
    expect(screen.getByText('Druga uwaga')).toBeTruthy();
  });

  it('hides a completed note until dates are chosen and lets it be restored', async () => {
    render(<EmployeeNotesCard employees={[]} canEdit />);
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Wykonane' })[0]); });
    expect(db.notes.b.completed).toBe(true);
    expect(screen.queryByText('Druga uwaga')).toBeNull();
    expect(screen.getByText('Pierwsza uwaga')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Filtruj po dacie' }));
    fireEvent.click(screen.getByRole('button', { name: '10.12.2026 (1)' }));
    expect(screen.getByText('Druga uwaga')).toBeTruthy();

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Przywróć' })); });
    fireEvent.click(screen.getByRole('button', { name: '10.12.2026 (1)' }));
    expect(screen.getByText('Druga uwaga')).toBeTruthy();
    expect(db.notes.b.completedAt).toBeNull();
  });

  it('shows three open notes first and the rest on demand', () => {
    for (const id of ['c', 'd']) db.notes[id] = { employeeId: id, employeeFullName: id, date: '2026-11-01', text: `Uwaga ${id}`, createdAt: `2026-11-01T1${id === 'c' ? 2 : 1}:00:00Z` };
    render(<EmployeeNotesCard employees={[]} />);
    expect(screen.queryByText('Uwaga d')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pokaż wszystkie (4)' }));
    expect(screen.getByText('Uwaga d')).toBeTruthy();
  });

  it('offers no action without edit rights', () => {
    render(<EmployeeNotesCard employees={[]} />);
    expect(screen.queryByRole('button', { name: 'Wykonane' })).toBeNull();
  });
});
