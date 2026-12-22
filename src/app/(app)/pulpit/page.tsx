'use client';

import { format } from 'date-fns';
import { PageHeader } from '@/components/page-header';
import { useAppContext } from '@/context/app-context';
import { useEmployees } from '@/hooks/use-employees';
import { EmployeeNotesCard } from '@/components/pulpit/employee-notes-card';
import { DashboardActionCards } from '@/components/dashboard-action-cards';
import { AbsentToday } from '@/components/pulpit/absent-today';
import { DashboardSkeleton } from '@/components/pulpit/dashboard-skeleton';
import { useDashboardData } from '@/components/pulpit/use-dashboard-data';
import { useI18n } from '@/lib/i18n';

/**
 * Pulpit pokazuje tylko to, co wymaga reakcji dziś: uwagi, sprawy do załatwienia i nieobecnych.
 * Wskaźniki i wykresy są w Statystykach, historia nieobecności w Obecności.
 */
export default function DashboardPage() {
  const {
    isLoading: isContextLoading,
    employees,
    statsHistory,
    absences,
    fingerprintAppointments,
    currentUser,
  } = useAppContext();
  const { employees: activeEmployees, isLoading: isEmployeesLoading } =
    useEmployees('aktywny');
  const { t, dateLocale } = useI18n();
  const isLoading = isContextLoading || isEmployeesLoading;
  const { onVacation, upcomingVacations } = useDashboardData({ activeEmployees, statsHistory });

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="mx-auto w-full max-w-6xl pb-8">
      <PageHeader
        title={t('nav.pulpit')}
        eyebrow={format(new Date(), 'EEEE, d MMMM', { locale: dateLocale })}
      />

      <div className="space-y-5">
        <DashboardActionCards
          employees={employees}
          fingerprintAppointments={fingerprintAppointments}
          isLoading={isLoading}
        />
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          <EmployeeNotesCard employees={employees} canEdit={!!currentUser && currentUser.role !== 'guest'} />
          <AbsentToday
            employees={activeEmployees}
            absences={absences}
            onVacation={onVacation}
            upcomingVacations={upcomingVacations}
          />
        </div>
      </div>
    </div>
  );
}
