'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAppContext } from '@/context/app-context';
import { useEmployees } from '@/hooks/use-employees';
import { useIsMobile } from '@/hooks/use-mobile';
import { AbsentOverview } from '@/components/absent-overview';
import { AbsenceDateSearchCard } from '@/components/absence-date-search-card';
import { EmployeeNotesCard } from '@/components/pulpit/employee-notes-card';
import { DashboardActionCards } from '@/components/dashboard-action-cards';
import { format } from 'date-fns';
import { useI18n } from '@/lib/i18n';
import { DashboardSkeleton } from '@/components/pulpit/dashboard-skeleton';
import { KpiCards } from '@/components/pulpit/kpi-cards';
import { VacationsCard } from '@/components/pulpit/vacations-card';
import { NotificationsCard } from '@/components/pulpit/notifications-card';
import { QuickLinksCard } from '@/components/pulpit/quick-links-card';
import { ChartsSection } from '@/components/pulpit/charts-section';
import { useDashboardData } from '@/components/pulpit/use-dashboard-data';

export default function DashboardPage() {
  const {
    isLoading: isContextLoading,
    employees,
    notifications,
    statsHistory,
    absences,
    fingerprintAppointments,
    isAdmin,
    currentUser,
  } = useAppContext();
  const { employees: activeEmployees, isLoading: isEmployeesLoading } =
    useEmployees('aktywny');
  const isMobile = useIsMobile();
  const { t, dateLocale } = useI18n();
  const [activeTab, setActiveTab] = useState('dzis');
  const isLoading = isContextLoading || isEmployeesLoading;

  const {
    stats,
    departmentData,
    nationalityData,
    upcomingHiresNote,
    turnoverRate,
    onVacation,
    upcomingVacations,
    recentNotifications,
    unreadCount,
  } = useDashboardData({ activeEmployees, notifications, statsHistory });

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  // --- Sekcje pulpitu (wspólne dla desktopu i mobile) ---
  const absenceSearchCard = (
    <AbsenceDateSearchCard employees={activeEmployees} absences={absences} />
  );

  const absentSection = (
    <div className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold tracking-tight">{t('dashboard.absentTitle')}</h2>
        <p className="text-xs text-muted-foreground">
          {t('dashboard.absentNote')}
        </p>
      </div>
      <AbsentOverview
        employees={activeEmployees}
        historicalEmployees={employees}
        absences={absences}
        isLoading={isLoading}
      />
    </div>
  );

  const vacationsCard = (
    <VacationsCard
      onVacation={onVacation}
      upcomingVacations={upcomingVacations}
    />
  );

  const chartsSection = (
    <ChartsSection
      departmentData={departmentData}
      nationalityData={nationalityData}
    />
  );

  const notificationsCard = (
    <NotificationsCard
      recentNotifications={recentNotifications}
      unreadCount={unreadCount}
    />
  );

  const summarySection = (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {notificationsCard}
      <QuickLinksCard isAdmin={isAdmin} />
    </div>
  );

  const mobileTabs = (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
      <TabsList className="grid h-auto w-full grid-cols-2">
        <TabsTrigger value="dzis" className="min-h-[48px] text-xs sm:text-sm">
          {t('dashboard.tabToday')}
        </TabsTrigger>
        <TabsTrigger
          value="statystyki"
          className="min-h-[48px] text-xs sm:text-sm"
        >
          {t('dashboard.tabStats')}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="dzis" className="mt-6">
        <div className="space-y-6">
          {absentSection}
          {absenceSearchCard}
          {vacationsCard}
          {notificationsCard}
        </div>
      </TabsContent>
      <TabsContent value="statystyki" className="mt-6">
        <div className="space-y-6">
          <KpiCards stats={stats} upcomingHiresNote={upcomingHiresNote} turnoverRate={turnoverRate} />
          {chartsSection}
        </div>
      </TabsContent>
    </Tabs>
  );

  return (
    <div className="flex min-h-full w-full flex-col gap-6 pb-8 sm:gap-8">
      {/* Header */}
      <PageHeader
        title={t('dashboard.greeting', { date: format(new Date(), 'EEEE, d MMMM', { locale: dateLocale }) })}
        description={t('dashboard.pageDesc')}
        className="mb-0"
      />

      <EmployeeNotesCard employees={employees} canEdit={!!currentUser && currentUser.role !== 'guest'} />

      <DashboardActionCards
        employees={employees}
        fingerprintAppointments={fingerprintAppointments}
        isLoading={isLoading}
      />

      {isMobile ? (
        /* Mobile: dzisiejszy przegląd i statystyki */
        mobileTabs
      ) : (
        /* Desktop: jeden scroll, wszystkie sekcje */
        <>
          {absentSection}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            {absenceSearchCard}
            {vacationsCard}
          </div>
          {summarySection}
          <section className="space-y-4" aria-labelledby="dashboard-statistics-title">
            <h2 id="dashboard-statistics-title" className="text-xl font-bold tracking-tight">{t('dashboard.tabStats')}</h2>
            <KpiCards stats={stats} upcomingHiresNote={upcomingHiresNote} turnoverRate={turnoverRate} />
            {chartsSection}
          </section>
        </>
      )}
    </div>
  );
}
