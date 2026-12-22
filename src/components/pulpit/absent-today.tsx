'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ChevronRight } from 'lucide-react';
import { Initials, ListGroup, ListSection, StatusChip, type ChipTone } from '@/components/ui/grouped-list';
import { ABSENCE_TYPE_META, getAbsenceType } from '@/lib/absence-types';
import { formatDate } from '@/lib/date';
import { useI18n } from '@/lib/i18n';
import type { Absence, AbsenceType, Employee } from '@/lib/types';
import { cn } from '@/lib/utils';

export const ABSENCE_TONE: Record<AbsenceType, ChipTone> = { unreported: 'red', sick: 'yellow', vacation: 'green' };

/** Nieobecni dziś (z urlopami) i zwijana lista zaplanowanych urlopów. */
export function AbsentToday({ employees, absences, onVacation, upcomingVacations }: {
  employees: Employee[];
  absences: Absence[];
  onVacation: Employee[];
  upcomingVacations: Employee[];
}) {
  const { t } = useI18n();
  const [showPlanned, setShowPlanned] = useState(false);

  const people = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const byId = new Map(employees.map((e) => [e.id, e]));
    const list = new Map<string, { employee: Employee; type: AbsenceType }>();
    absences.forEach((a) => {
      const employee = byId.get(a.employeeId);
      if (a.date === today && employee && !list.has(employee.id)) list.set(employee.id, { employee, type: getAbsenceType(a) });
    });
    onVacation.forEach((employee) => {
      if (!list.has(employee.id)) list.set(employee.id, { employee, type: 'vacation' });
    });
    return [...list.values()].sort((a, b) => a.employee.fullName.localeCompare(b.employee.fullName, 'pl'));
  }, [employees, absences, onVacation]);

  const row = (employee: Employee, detail: string, chip?: React.ReactNode) => (
    <div key={employee.id} className="flex min-h-[56px] items-center gap-3 px-3 py-2">
      <Initials name={employee.fullName} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{employee.fullName}</p>
        <p className="truncate text-[13px] text-muted-foreground">{detail}</p>
      </div>
      {chip}
    </div>
  );

  return (
    <ListSection
      id="dashboard-absent-title"
      title={`${t('dashboard.absentToday')}${people.length ? ` · ${people.length}` : ''}`}
      action={
        <Link href="/odwiedzalnosc" className="flex min-h-9 shrink-0 items-center text-sm font-semibold text-primary">
          {t('nav.odwiedzalnosc')}
          <ChevronRight className="h-4 w-4" />
        </Link>
      }
    >
      <ListGroup>
        {people.length === 0 && <p className="px-4 py-4 text-sm text-muted-foreground">{t('dashboard.allPresent')}</p>}
        {people.map(({ employee, type }) => row(
          employee,
          [employee.department, employee.jobTitle].filter(Boolean).join(' · ') || '—',
          <StatusChip tone={ABSENCE_TONE[type]}>{t(ABSENCE_TYPE_META[type].labelKey)}</StatusChip>,
        ))}
        {upcomingVacations.length > 0 && (
          <button type="button" aria-expanded={showPlanned} onClick={() => setShowPlanned(!showPlanned)}
            className="flex min-h-11 w-full items-center justify-between gap-2 px-4 text-sm font-semibold text-primary">
            {t('dashboard.plannedVacations')} ({upcomingVacations.length})
            <ChevronRight className={cn('h-4 w-4 transition-transform', showPlanned && 'rotate-90')} />
          </button>
        )}
        {showPlanned && upcomingVacations.map((employee) => row(
          employee,
          `${formatDate(employee.vacationStartDate)} – ${formatDate(employee.vacationEndDate)}`,
        ))}
      </ListGroup>
    </ListSection>
  );
}
