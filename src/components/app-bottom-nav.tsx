'use client';

import React from 'react';
import Link from 'next/link';
import { LogIn, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useIsMobile, useHasMounted } from '@/hooks/use-mobile';
import { useAppContext } from '@/context/app-context';
import { useI18n } from '@/lib/i18n';

import { getNavRole, getPrimaryItems, isMenuItemActive } from './app-navigation';

interface AppBottomNavProps {
  pathname: string;
  onOpenMenu: () => void;
}

const AppBottomNav = ({ pathname, onOpenMenu }: AppBottomNavProps) => {
  const isMobile = useIsMobile();
  const hasMounted = useHasMounted();
  const { isAdmin, isEditor } = useAppContext();
  const { t } = useI18n();

  if (!hasMounted || !isMobile) return null;

  // Tryb pełnoekranowy — brak nav podczas edycji pracownika (Android pattern)
  if (pathname.startsWith('/pracownicy/') || pathname.startsWith('/szablony-email/')) return null;

  const role = getNavRole(isAdmin, isEditor);
  const primaryItems = getPrimaryItems(role);
  const moreActive = !primaryItems.some((item) => isMenuItemActive(pathname, item));

  const tabClass = 'flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[20px] py-1.5 transition-colors duration-150';
  const activeClass = 'bg-accent text-accent-foreground';
  const labelClass = 'max-w-full truncate text-[11px] font-semibold leading-none tracking-tight';

  return (
    // Pływająca pigułka nad treścią — puste miejsce obok niej nie przechwytuje dotyku
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden">
        <nav aria-label={t('nav.bottomNav')} className="pointer-events-auto mx-auto flex w-full max-w-md items-stretch gap-1 rounded-[26px] border border-border bg-card p-1.5 shadow-[0_8px_30px_rgba(60,30,10,0.18)]">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const isActive = isMenuItemActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                aria-current={isActive ? 'page' : undefined}
                className={cn(tabClass, isActive ? activeClass : 'text-muted-foreground')}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.2 : 1.75} />
                <span className={labelClass}>{t(item.shortLabel ?? item.label)}</span>
              </Link>
            );
          })}

          {role === 'guest' ? (
            <Link href="/login" className={cn(tabClass, 'text-muted-foreground')}>
              <LogIn className="h-[22px] w-[22px]" strokeWidth={1.75} />
              <span className={labelClass}>{t('nav.login')}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label={t('nav.moreSections')}
              className={cn(tabClass, moreActive ? activeClass : 'text-muted-foreground')}
            >
              <MoreHorizontal className="h-[22px] w-[22px]" strokeWidth={moreActive ? 2.2 : 1.75} />
              <span className={labelClass}>{t('nav.more')}</span>
            </button>
          )}
        </nav>
    </div>
  );
};

export default AppBottomNav;
