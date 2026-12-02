'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Building, Briefcase, TrendingUp, CalendarClock } from 'lucide-react';
import type { DashboardStats, TurnoverRate } from './use-dashboard-data';
import { useI18n } from '@/lib/i18n';

type KpiCardsProps = {
  stats: DashboardStats;
  upcomingHiresNote: string | null;
  turnoverRate: TurnoverRate;
};

export function KpiCards({ stats, upcomingHiresNote, turnoverRate }: KpiCardsProps) {
  const { t } = useI18n();
  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
      <Card className="surface-elevated min-w-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-3.5 pb-1.5 pt-3.5 sm:px-5 sm:pt-5 sm:pb-2">
          <CardTitle className="text-xs sm:text-[13px] leading-tight font-semibold uppercase tracking-wider text-muted-foreground">
            {t('dashboard.activeEmployees')}
          </CardTitle>
          <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Users className="h-4 w-4" />
          </span>
        </CardHeader>
        <CardContent className="px-3.5 pb-3.5 sm:px-5 sm:pb-5">
          <div className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl text-foreground">
            {stats.totalActiveEmployees}
          </div>
          <p className="hidden text-xs text-muted-foreground mt-1 sm:block">
            {t('dashboard.totalEmployees')}
          </p>
          {upcomingHiresNote && (
            <p className="text-xs leading-tight mt-1.5 text-amber-600 dark:text-amber-400 flex items-start gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 mt-px shrink-0" />
              <span><span className="sm:hidden">{t('dashboard.laterStart', { count: stats.upcomingHires })}</span><span className="hidden sm:inline">{upcomingHiresNote}</span></span>
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="surface-elevated min-w-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-3.5 pb-1.5 pt-3.5 sm:px-5 sm:pt-5 sm:pb-2">
          <CardTitle className="text-xs sm:text-[13px] leading-tight font-semibold uppercase tracking-wider text-muted-foreground">
            {t('dashboard.departments')}
          </CardTitle>
          <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Building className="h-4 w-4" />
          </span>
        </CardHeader>
        <CardContent className="px-3.5 pb-3.5 sm:px-5 sm:pb-5">
          <div className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">{stats.totalDepartments}</div>
          <p className="hidden text-xs text-muted-foreground mt-1 sm:block">
            {t('dashboard.departmentsDesc')}
          </p>
        </CardContent>
      </Card>

      <Card className="surface-elevated min-w-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-3.5 pb-1.5 pt-3.5 sm:px-5 sm:pt-5 sm:pb-2">
          <CardTitle className="text-xs sm:text-[13px] leading-tight font-semibold uppercase tracking-wider text-muted-foreground">
            {t('dashboard.jobTitles')}
          </CardTitle>
          <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Briefcase className="h-4 w-4" />
          </span>
        </CardHeader>
        <CardContent className="px-3.5 pb-3.5 sm:px-5 sm:pb-5">
          <div className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">{stats.totalJobTitles}</div>
          <p className="hidden text-xs text-muted-foreground mt-1 sm:block">
            {t('dashboard.jobTitlesDesc')}
          </p>
        </CardContent>
      </Card>

      <Card className="surface-elevated min-w-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-3.5 pb-1.5 pt-3.5 sm:px-5 sm:pt-5 sm:pb-2">
          <CardTitle className="text-xs sm:text-[13px] leading-tight font-semibold uppercase tracking-wider text-muted-foreground">
            {t('dashboard.turnover')}
          </CardTitle>
          <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <TrendingUp className="h-4 w-4" />
          </span>
        </CardHeader>
        <CardContent className="px-3.5 pb-3.5 sm:px-5 sm:pb-5">
          <div className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
            {turnoverRate ? `${turnoverRate.rate}%` : '—'}
          </div>
          <p className="hidden text-xs text-muted-foreground mt-1 line-clamp-1 sm:block">
            {turnoverRate
              ? t('dashboard.turnoverDetail', { terminations: turnoverRate.totalTerminations, avg: turnoverRate.avgHeadcount })
              : t('dashboard.notEnoughData')}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
