'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppContext } from '@/context/app-context';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useI18n } from '@/lib/i18n';
import { getNavRole, getVisibleSections, isNavItemActive } from './app-navigation';

const SIDEBAR_COLLAPSED_KEY = 'baza-st-sidebar-collapsed';

export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-foreground text-background shadow-sm',
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path
          d="M5 6.5H15.5L19 10H8.5L5 6.5Z"
          fill="currentColor"
        />
        <path
          d="M5 14H15.5L19 17.5H8.5L5 14Z"
          fill="hsl(var(--primary))"
        />
      </svg>
    </div>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const { isAdmin, isEditor } = useAppContext();
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(
        window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'
      );
    } catch {
      // localStorage niedostępny — zostaje stan domyślny
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignorujemy brak dostępu do localStorage
      }
      return next;
    });
  };

  const role = getNavRole(isAdmin, isEditor);
  const sections = getVisibleSections(role);

  return (
    <aside
      className={cn(
        'hidden md:flex flex-col shrink-0 h-dvh border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-in-out',
        collapsed ? 'w-[68px]' : 'w-[236px]'
      )}
    >
      {/* Brand */}
      <div
        className={cn(
          'flex-none flex h-14 items-center gap-3 overflow-hidden border-b border-sidebar-border px-4',
          collapsed && 'justify-center px-0'
        )}
      >
        <BrandMark />
        {!collapsed && (
          <div className="flex flex-col min-w-0">
            <span className="whitespace-nowrap font-heading text-sm font-bold tracking-tight text-foreground leading-none">
              Baza<span className="text-primary">-ST</span>
            </span>
            <span className="mt-1 text-[11px] font-medium text-muted-foreground leading-none">
              Strumet Kadry
            </span>
          </div>
        )}
      </div>

      <ScrollArea className="flex-1 w-full py-3" type="scroll">
        <nav className="flex flex-col gap-5 px-2.5" aria-label={t('nav.mainNav')}>
          {sections.map((section) => (
            <div key={section.title} className="flex flex-col gap-0.5">
              {!collapsed && (
                <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/70">
                  {t(section.title)}
                </p>
              )}
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = isNavItemActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? t(item.label) : undefined}
                    className={cn(
                      'relative flex min-h-10 items-center gap-2.5 overflow-hidden rounded-lg px-2.5 text-[13px] font-medium transition-colors',
                      collapsed && 'justify-center px-0',
                      isActive
                        ? 'bg-primary/10 font-semibold text-primary'
                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                    )}
                  >
                    {isActive && (
                      <div className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary" />
                    )}
                    <Icon
                      className="h-[18px] w-[18px] shrink-0"
                      strokeWidth={isActive ? 2.15 : 1.75}
                    />
                    {!collapsed && (
                      <span className="whitespace-nowrap truncate">{t(item.label)}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </ScrollArea>

      <div className="flex-none border-t border-sidebar-border p-2.5">
        <button
          onClick={toggleCollapsed}
          title={collapsed ? t('nav.expand') : t('nav.collapse')}
          className={cn(
            'flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground',
            collapsed && 'justify-center px-0'
          )}
        >
          {collapsed ? (
            <ChevronsRight className="h-[18px] w-[18px] shrink-0" />
          ) : (
            <>
              <ChevronsLeft className="h-[18px] w-[18px] shrink-0" />
              <span className="whitespace-nowrap text-[13px] font-medium">
                {t('nav.collapse')}
              </span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
