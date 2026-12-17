'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CalendarClock,
  Fingerprint,
  FileClock,
  UserPlus,
  UserX,
} from 'lucide-react';

import { getDashboardActions } from '@/lib/dashboard-actions';
import { buildHarmonogram, type HarmonogramData } from '@/lib/harmonogram';
import type { Employee, FingerprintAppointment } from '@/lib/types';
import { useI18n } from '@/lib/i18n';

interface DashboardActionCardsProps {
  employees: Employee[];
  fingerprintAppointments: FingerprintAppointment[];
  isLoading?: boolean;
}

interface ShortageSummary {
  missing: number;
  positions: number;
}

const cardClass =
  'surface-elevated group flex min-w-0 flex-col justify-between gap-3 p-4 transition-all duration-150 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function namesPreview(items: { fullName: string }[], emptyText: string): string {
  if (items.length === 0) return emptyText;
  const preview = items.slice(0, 2).map((item) => item.fullName).join(', ');
  return items.length > 2 ? `${preview} +${items.length - 2}` : preview;
}

export function DashboardActionCards({
  employees,
  fingerprintAppointments,
  isLoading = false,
}: DashboardActionCardsProps) {
  const actions = useMemo(
    () => getDashboardActions({ employees, appointments: fingerprintAppointments }),
    [employees, fingerprintAppointments]
  );

  const { t, tp } = useI18n();
  const [shortage, setShortage] = useState<ShortageSummary | null>(null);
  const [shortageFailed, setShortageFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/harmonogram', { cache: 'no-store', signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<HarmonogramData>;
      })
      .then((data) => {
        const summary = buildHarmonogram(data).rows.reduce<ShortageSummary>(
          (acc, row) => {
            row.positions.forEach((position) => {
              const missing = Math.max(0, position.potrzeby - position.obecnie);
              if (missing > 0) {
                acc.missing += missing;
                acc.positions += 1;
              }
            });
            return acc;
          },
          { missing: 0, positions: 0 }
        );
        setShortage(summary);
      })
      .catch(() => {
        if (!controller.signal.aborted) setShortageFailed(true);
      });
    return () => controller.abort();
  }, []);

  const shortageValue = isLoading ? '—' : shortage ? String(shortage.missing) : '—';
  const shortageHint = isLoading
    ? t('dashboard.loading')
    : shortageFailed
      ? t('dashboard.openStaffing')
      : shortage === null
        ? t('dashboard.countingGaps')
        : shortage.missing === 0
          ? t('dashboard.fullyStaffed')
          : tp('dashboard.positionsShort', shortage.positions);
  const hasShortage = !isLoading && !!shortage && shortage.missing > 0;

  const terminationsCount = isLoading ? '—' : String(actions.terminationsThisWeek.length);
  const hiresCount = isLoading ? '—' : String(actions.hiresThisWeek.length);

  const reminderRows = [
    {
      href: '/terminy?tab=umowy',
      label: t('dashboard.contracts30'),
      count: actions.expiringContracts.length,
      icon: FileClock,
    },
    {
      href: '/terminy?tab=odciski',
      label: t('dashboard.fingerprints'),
      count: actions.upcomingAppointments.length,
      icon: Fingerprint,
    },
    {
      href: '/terminy?tab=zwolnienia',
      label: t('dashboard.plannedTerminations'),
      count: actions.plannedTerminations.length,
      icon: CalendarClock,
    },
  ];
  const remindersTotal = reminderRows.reduce((sum, row) => sum + row.count, 0);

  return (
    <section className="space-y-3" aria-labelledby="dashboard-actions-title">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="dashboard-actions-title" className="text-xl font-bold tracking-tight">
          {t('dashboard.actionsTitle')}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t('dashboard.actionsHint')}
        </p>
      </div>

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 items-stretch">
        <Link
          href="/harmonogram?braki=1"
          className={`${cardClass} ${hasShortage ? 'border-l-[3px] border-l-destructive' : 'border-l-[3px] border-l-emerald-500'}`}
          aria-label={t('dashboard.gapsTodayLabel', { value: shortageValue })}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('dashboard.gapsToday')}</span>
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${hasShortage ? 'bg-destructive/10 text-destructive' : 'bg-emerald-500/10 text-emerald-600'}`}>
              <AlertTriangle className="h-4 w-4 shrink-0" />
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <span
                className={
                  hasShortage
                    ? 'text-3xl font-bold tracking-tight tabular-nums text-destructive'
                    : 'text-3xl font-bold tracking-tight tabular-nums text-foreground'
                }
              >
                {shortageValue}
              </span>
              <p className="mt-1 text-xs leading-snug text-muted-foreground">{shortageHint}</p>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
          </div>
        </Link>

        <Link
          href="/terminy?tab=zwolnienia"
          className={`${cardClass} border-l-[3px] border-l-amber-500`}
          aria-label={t('dashboard.terminationsWeekLabel', { value: terminationsCount })}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t('dashboard.terminationsWeek')}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <UserX className="h-4 w-4 shrink-0" />
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <span className="text-3xl font-bold tracking-tight tabular-nums">{terminationsCount}</span>
              <p className="mt-1 truncate text-xs leading-snug text-muted-foreground">
                {isLoading ? t('dashboard.loading') : namesPreview(actions.terminationsThisWeek, t('dashboard.noneThisWeek'))}
              </p>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
          </div>
        </Link>

        <Link
          href="/aktywni?zatrudnienie=tydzien"
          className={`${cardClass} border-l-[3px] border-l-emerald-500`}
          aria-label={t('dashboard.hiresWeekLabel', { value: hiresCount })}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t('dashboard.hiresWeek')}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <UserPlus className="h-4 w-4 shrink-0" />
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <span className="text-3xl font-bold tracking-tight tabular-nums">{hiresCount}</span>
              <p className="mt-1 truncate text-xs leading-snug text-muted-foreground">
                {isLoading ? t('dashboard.loading') : namesPreview(actions.hiresThisWeek, t('dashboard.noneThisWeek'))}
              </p>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
          </div>
        </Link>

        <div className={`${cardClass} border-l-[3px] border-l-primary`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('dashboard.reminders')}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Bell className="h-4 w-4 shrink-0" />
            </span>
          </div>
          <ul className="space-y-0.5">
            {reminderRows.map((row) => {
              const Icon = row.icon;
              return (
                <li key={row.href}>
                  <Link
                    href={row.href}
                    className="-mx-2 flex min-h-8 items-center justify-between gap-2 rounded-lg px-2 py-1 text-[13px] hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{row.label}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-foreground">
                      {isLoading ? '—' : row.count}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="text-[11px] font-medium text-muted-foreground">
            {t('dashboard.remindersTotal', { value: isLoading ? '—' : remindersTotal })}
          </p>
        </div>
      </div>
    </section>
  );
}
