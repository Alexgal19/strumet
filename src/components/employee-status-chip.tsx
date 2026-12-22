'use client';

import { CheckCheck, Send } from 'lucide-react';
import { StatusChip, type ChipTone } from '@/components/ui/grouped-list';
import { ABSENCE_TYPE_META } from '@/lib/absence-types';
import { formatDate, isOnVacation, parseMaybeDate } from '@/lib/date';
import { useI18n } from '@/lib/i18n';
import type { Employee } from '@/lib/types';

const LEGALIZATION_TONES: Record<string, ChipTone> = {
  'Wiza': 'blue',
  'Karta pobytu Polska': 'green',
  'Karta pobytu innego kraju': 'green',
  'Otrzymana decyzja': 'green',
  'Wniosek na KP złożony': 'orange',
  'Wniosek na KP w innym urzędzie': 'yellow',
  'Złożone odciski': 'orange',
  'Dosłane dokumenty do urzędu': 'blue',
};

export function LegalizationChip({ status, className }: { status: string; className?: string }) {
  return (
    <StatusChip tone={LEGALIZATION_TONES[status] ?? 'gray'} className={className}>
      <span className="truncate" title={status}>{status}</span>
    </StatusChip>
  );
}

export function isPlannedTermination(employee: Employee): boolean {
  const planned = parseMaybeDate(employee.plannedTerminationDate);
  if (!planned) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return planned.setHours(0, 0, 0, 0) >= today.getTime();
}

/** Jedna plakietka na wiersz listy: najważniejsza informacja o pracowniku. */
export function EmployeeStatusChip({ employee, isAbsentToday, showViber }: {
  employee: Employee;
  isAbsentToday?: boolean;
  showViber?: boolean;
}) {
  const { t } = useI18n();

  if (showViber) {
    const sent = !!employee.viberSent;
    const Icon = sent ? CheckCheck : Send;
    const label = sent ? t('employee.viberSent') : t('employee.viberNotSent');
    return (
      <StatusChip tone={sent ? 'green' : 'red'} className="gap-1">
        <Icon className="h-3 w-3" aria-hidden="true" />
        <span aria-hidden="true">Viber</span>
        <span className="sr-only">{label}</span>
      </StatusChip>
    );
  }
  if (isAbsentToday) return <StatusChip tone="red">{t('employee.absent')}</StatusChip>;
  if (isOnVacation(employee.vacationStartDate, employee.vacationEndDate)) {
    return <StatusChip tone="green">{t(ABSENCE_TYPE_META.vacation.labelKey)}</StatusChip>;
  }
  if (isPlannedTermination(employee)) {
    return (
      <StatusChip tone="orange">
        <span title={t('employee.plannedTermination', { date: formatDate(employee.plannedTerminationDate) })}>{t('employee.leaving')}</span>
      </StatusChip>
    );
  }
  const status = employee.legalizationStatus;
  if (status && status !== 'Brak') return <LegalizationChip status={status} className="max-w-[104px]" />;
  return null;
}
