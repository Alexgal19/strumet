'use client';

import { useAppContext } from '@/context/app-context';
import { useEmployees } from '@/hooks/use-employees';
import { KpiCards } from '@/components/pulpit/kpi-cards';
import { ChartsSection } from '@/components/pulpit/charts-section';
import { useDashboardData } from '@/components/pulpit/use-dashboard-data';

/** Wskaźniki i wykresy załogi (dawniej na Pulpicie). */
export function OverviewTab() {
  const { statsHistory } = useAppContext();
  const { employees } = useEmployees('aktywny');
  const { stats, departmentData, nationalityData, upcomingHiresNote, turnoverRate } =
    useDashboardData({ activeEmployees: employees, statsHistory });

  return (
    <div className="space-y-6">
      <KpiCards stats={stats} upcomingHiresNote={upcomingHiresNote} turnoverRate={turnoverRate} />
      <ChartsSection departmentData={departmentData} nationalityData={nationalityData} />
    </div>
  );
}
