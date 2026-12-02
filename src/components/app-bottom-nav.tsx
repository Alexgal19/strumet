'use client';

import React from 'react';
import Link from 'next/link';
import { LogIn, Menu } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useIsMobile, useHasMounted } from '@/hooks/use-mobile';
import { useAppContext } from '@/context/app-context';
import { useI18n } from '@/lib/i18n';

import { getNavRole, getPrimaryItems, isNavItemActive } from './app-navigation';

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
  const moreActive = !primaryItems.some((item) => isNavItemActive(pathname, item.href));

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden">
      {/* Safe area + background */}
      <div className="bg-card/95 backdrop-blur-md border-t border-border/80 pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(15,23,42,0.04)] dark:shadow-[0_-2px_12px_rgba(0,0,0,0.3)]">
        <nav aria-label={t('nav.bottomNav')} className="flex w-full items-stretch justify-around px-1.5 max-w-md mx-auto">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const isActive = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] transition-colors duration-150',
                  isActive ? 'text-primary' : 'text-muted-foreground'
                )}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 h-[2.5px] w-8 rounded-b-full bg-primary" />
                )}
                <span className={cn(
                  'flex items-center justify-center w-11 h-7 rounded-lg transition-colors duration-150',
                  isActive ? 'bg-primary/10' : ''
                )}>
                  <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.2 : 1.75} />
                </span>
                <span className={cn(
                  'text-[11px] font-medium tracking-tight transition-colors',
                  isActive ? 'text-primary font-semibold' : 'text-muted-foreground'
                )}>
                  {t(item.shortLabel ?? item.label)}
                </span>
              </Link>
            );
          })}

          {role === 'guest' ? (
            <Link href="/login" className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] text-muted-foreground">
              <span className="flex h-7 w-11 items-center justify-center rounded-lg"><LogIn className="h-[19px] w-[19px]" /></span>
              <span className="text-[11px] font-medium tracking-tight">{t('nav.login')}</span>
            </Link>
          ) : (
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label={t('nav.moreSections')}
            className={cn('relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] hover:text-foreground transition-colors duration-150', moreActive ? 'text-primary' : 'text-muted-foreground')}
          >
            {moreActive && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 h-[2.5px] w-8 rounded-b-full bg-primary" />
            )}
            <span className={cn("relative flex items-center justify-center w-11 h-7 rounded-lg", moreActive && "bg-primary/10")}>
              <Menu className="h-[19px] w-[19px]" strokeWidth={moreActive ? 2.2 : 1.75} />
            </span>
            <span className={cn("text-[11px] font-medium tracking-tight", moreActive && "font-semibold")}>{t('nav.more')}</span>
          </button>
          )}
        </nav>
      </div>
    </div>
  );
};

export default AppBottomNav;
