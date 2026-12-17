import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { EmployeeNotesCard } from '@/components/pulpit/employee-notes-card';
import type { Employee } from '@/lib/types';

vi.mock('@/lib/firebase', () => ({ getFirebaseServices: () => ({ db: {} }) }));
vi.mock('firebase/database', () => ({
  ref: () => ({}),
  onValue: (_ref: unknown, callback: (snapshot: unknown) => void) => {
    const entries = [
      { key: 'a', val: () => ({ employeeId: '1', employeeFullName: 'Anna', date: '2026-12-01', text: 'Pierwsza uwaga', createdAt: '2026-12-01T10:00:00Z' }) },
      { key: 'b', val: () => ({ employeeId: '2', employeeFullName: 'Jan', date: '2026-12-10', text: 'Druga uwaga', createdAt: '2026-12-10T10:00:00Z' }) },
    ];
    callback({ forEach: (visit: (entry: unknown) => void) => entries.forEach(visit) });
    return () => {};
  },
}));

describe('EmployeeNotesCard', () => {
  it('filters both dates inclusively and preserves historical employee names', () => {
    render(<EmployeeNotesCard employees={[{ id: '1', fullName: 'Anna Nowa' } as Employee]} />);
    expect(screen.getByText('Anna Nowa')).toBeTruthy();
    expect(screen.getByText('Jan')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Od'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Do'), { target: { value: '2026-12-10' } });
    expect(screen.queryByText('Pierwsza uwaga')).toBeNull();
    expect(screen.getByText('Druga uwaga')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Do'), { target: { value: '2026-12-09' } });
    expect(screen.getByRole('alert').textContent).toContain('Data początkowa');
  });
});
