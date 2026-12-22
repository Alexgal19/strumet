'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CalendarClock,
  UserPlus,
  UserX,
} from 'lucide-react';

import { getDashboardActions } from '@/lib/dashboard-actions';
import { buildHarmonogram, type HarmonogramData } from '@/lib/harmonogram';
import type { Employee, FingerprintAppointment } from '@/lib/types';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface DashboardActionCardsProps {
  employees: Employee[];
  fingerprintAppointments: FingerprintAppointment[];
  isLoading?: boolean;
}

interface ShortageSummary {
  missing: number;
  positions: number;
}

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

  const contracts = actions.expiringContracts.length;
  const fingerprints = actions.upcomingAppointments.length;
  const planned = actions.plannedTerminations.length;
  const deadlines = contracts + fingerprints + planned;

  const rows = [
    {
      href: '/harmonogram?braki=1',
      title: t('dashboard.gapsToday'),
      hint: shortageHint,
      value: shortageValue,
      label: t('dashboard.gapsTodayLabel', { value: shortageValue }),
      icon: AlertTriangle,
      hot: hasShortage,
    },
    {
      href: '/terminy?tab=zwolnienia',
      title: t('dashboard.terminationsWeek'),
      hint: isLoading ? t('dashboard.loading') : namesPreview(actions.terminationsThisWeek, t('dashboard.noneThisWeek')),
      value: terminationsCount,
      label: t('dashboard.terminationsWeekLabel', { value: terminationsCount }),
      icon: UserX,
    },
    {
      href: '/aktywni?zatrudnienie=tydzien',
      title: t('dashboard.hiresWeek'),
      hint: isLoading ? t('dashboard.loading') : namesPreview(actions.hiresThisWeek, t('dashboard.noneThisWeek')),
      value: hiresCount,
      label: t('dashboard.hiresWeekLabel', { value: hiresCount }),
      icon: UserPlus,
    },
    {
      href: '/terminy',
      title: t('calendar.deadlines'),
      hint: `${t('dashboard.contracts30')}: ${contracts} · ${t('dashboard.fingerprints')}: ${fingerprints} · ${t('dashboard.plannedTerminations')}: ${planned}`,
      value: isLoading ? '—' : String(deadlines),
      icon: CalendarClock,
    },
  ];

  // Kafle jak w liczniku zadań: pierwszy ciemny, reszta beżowe
  return (
    <section aria-labelledby="dashboard-actions-title">
      <h2 id="dashboard-actions-title" className="sr-only">{t('dashboard.needsAttention')}</h2>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {rows.map((row, index) => {
          const Icon = row.icon;
          const dark = index === 0;
          return (
            <Link
              key={row.title}
              href={row.href}
              aria-label={row.label}
              className={cn(
                'flex min-h-[108px] min-w-0 flex-col rounded-2xl p-3.5 transition-[filter] hover:brightness-95 active:brightness-90',
                dark ? 'bg-ink text-ink-foreground' : 'bg-secondary'
              )}
            >
              <span className="flex items-start justify-between gap-2">
                <span
                  className={cn(
                    'text-3xl font-bold leading-none tabular-nums',
                    row.hot && (dark ? 'text-[#ff9f7d] dark:text-[#b63220]' : 'text-destructive')
                  )}
                >
                  {row.value}
                </span>
                <Icon className="h-4 w-4 shrink-0 opacity-60" />
              </span>
              <span className="mt-2 text-sm font-semibold leading-tight">{row.title}</span>
              <span className="mt-1 line-clamp-2 text-xs leading-snug opacity-70">{row.hint}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
