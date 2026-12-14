import type { TransferRecord } from './przyjecia-historia';

export interface EmployeeTransferChange {
  field: 'department' | 'jobTitle';
  from: string;
  to: string;
  date: string; // yyyy-mm-dd
}

/** Zmiany działu i stanowiska danego pracownika, od najnowszej. Jeden wpis dziennika może dać obie zmiany. */
export function getEmployeeTransferChanges(
  transfers: TransferRecord[],
  employeeId: string
): EmployeeTransferChange[] {
  return transfers
    .filter(t => t.employeeId === employeeId)
    .sort((a, b) => (b.at || b.date || '').localeCompare(a.at || a.date || ''))
    .flatMap(t => {
      const changes: EmployeeTransferChange[] = [
        // RTDB może pominąć puste pola — traktujemy brak jak pusty tekst.
        { field: 'department', from: t.fromDepartment || '', to: t.toDepartment || '', date: t.date },
        { field: 'jobTitle', from: t.fromJobTitle || '', to: t.toJobTitle || '', date: t.date },
      ];
      return changes.filter(c => c.from !== c.to);
    });
}
