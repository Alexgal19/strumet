import { describe, expect, it } from 'vitest';
import { getEmployeeTransferChanges } from '@/lib/employee-transfers';
import type { TransferRecord } from '@/lib/przyjecia-historia';

const rec = (over: Partial<TransferRecord>): TransferRecord => ({
  employeeId: 'e1',
  fullName: 'Kowalski Jan',
  fromDepartment: 'Spawalnia',
  fromJobTitle: 'Spawacz',
  toDepartment: 'Spawalnia',
  toJobTitle: 'Spawacz',
  date: '2026-10-01',
  ...over,
});

describe('getEmployeeTransferChanges', () => {
  it('zwraca tylko zmiany wskazanego pracownika', () => {
    const list = [rec({ toDepartment: 'Lakiernia' }), rec({ employeeId: 'e2', toDepartment: 'Magazyn' })];
    expect(getEmployeeTransferChanges(list, 'e1')).toEqual([
      { field: 'department', from: 'Spawalnia', to: 'Lakiernia', date: '2026-10-01' },
    ]);
  });

  it('zmiana samego stanowiska nie daje zmiany działu', () => {
    const changes = getEmployeeTransferChanges([rec({ toJobTitle: 'Brygadzista' })], 'e1');
    expect(changes.map(c => c.field)).toEqual(['jobTitle']);
  });

  it('jednoczesna zmiana działu i stanowiska daje dwa wpisy', () => {
    const changes = getEmployeeTransferChanges([rec({ toDepartment: 'Lakiernia', toJobTitle: 'Lakiernik' })], 'e1');
    expect(changes.map(c => c.field)).toEqual(['department', 'jobTitle']);
  });

  it('sortuje od najnowszej, także w obrębie jednego dnia', () => {
    const changes = getEmployeeTransferChanges([
      rec({ toDepartment: 'A', at: '2026-10-01T08:00:00.000Z' }),
      rec({ fromDepartment: 'A', toDepartment: 'B', at: '2026-10-01T12:00:00.000Z' }),
    ], 'e1');
    expect(changes.map(c => c.to)).toEqual(['B', 'A']);
  });
});
