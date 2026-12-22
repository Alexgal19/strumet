'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { startOfDay } from 'date-fns';
import { useAppContext } from '@/context/app-context';
import { isActiveEmployee, isEffectivelyTerminated } from '@/lib/employee-status';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Przełącznik „Aktywni | Zwolnieni” — zastępuje osobną pozycję „Zwolnieni” w menu. */
export function EmployeesSwitch({ className }: { className?: string }) {
  const pathname = usePathname();
  const { employees } = useAppContext();
  const { t } = useI18n();

  const counts = useMemo(() => {
    const today = startOfDay(new Date());
    return {
      active: employees.filter((e) => isActiveEmployee(e, today)).length,
      former: employees.filter((e) => e.status === 'zwolniony' || (e.status === 'aktywny' && isEffectivelyTerminated(e, today))).length,
    };
  }, [employees]);

  const tabs = [
    { href: '/aktywni', label: t('employee.switchActive'), count: counts.active },
    { href: '/zwolnieni', label: t('nav.zwolnieni'), count: counts.former },
  ];

  return (
    <nav aria-label={t('nav.aktywniShort')} className={cn('flex shrink-0 rounded-xl bg-secondary p-0.5', className)}>
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-4 text-[13px] font-semibold transition-colors',
              active ? 'bg-card text-foreground shadow-sm dark:bg-zinc-600' : 'text-muted-foreground'
            )}
          >
            {tab.label}
            <span className="font-medium tabular-nums text-muted-foreground">{tab.count}</span>
          </Link>
        );
      })}
    </nav>
  );
}
