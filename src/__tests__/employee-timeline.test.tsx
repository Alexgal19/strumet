import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Employee } from '@/lib/types';

vi.mock('@/context/app-context', () => ({
  useAppContext: () => ({
    absences: [],
    clothingIssuances: [],
    circulationCards: [],
    fingerprintAppointments: [],
    transfers: [
      {
        id: 't1', employeeId: 'e1', fullName: 'Kowalski Jan', date: '2026-10-05',
        fromDepartment: 'Spawalnia', toDepartment: 'Lakiernia',
        fromJobTitle: 'Spawacz', toJobTitle: 'Lakiernik',
      },
    ],
  }),
}));

import { EmployeeTimeline } from '@/components/employee-timeline';

describe('EmployeeTimeline', () => {
  it('pokazuje zmianę działu i stanowiska z datą', () => {
    render(<EmployeeTimeline employee={{ id: 'e1', hireDate: '2026-01-10' } as Employee} />);
    expect(screen.getByText('Zmiana działu: Spawalnia → Lakiernia')).toBeTruthy();
    expect(screen.getByText('Zmiana stanowiska: Spawacz → Lakiernik')).toBeTruthy();
    expect(screen.getAllByText('05.10.2026')).toHaveLength(2);
  });
});
