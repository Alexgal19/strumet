'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { ChevronRight, ChevronsLeft, ChevronsRight, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppContext } from '@/context/app-context';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Initials } from '@/components/ui/grouped-list';
import { getFirebaseServices } from '@/lib/firebase';
import type { TranslationKey } from '@/lib/i18n';
import { useI18n } from '@/lib/i18n';
import { getMenuSections, getNavRole, isMenuItemActive, type MenuItem } from './app-navigation';

const SIDEBAR_COLLAPSED_KEY = 'baza-st-sidebar-collapsed';

const ROLE_LABEL: Record<'admin' | 'editor' | 'guest', TranslationKey> = {
  admin: 'settings.administrator',
  editor: 'settings.colleague',
  guest: 'settings.guest',
};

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
  const { isAdmin, isEditor, currentUser } = useAppContext();
  const router = useRouter();
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  // Ręcznie rozwinięte/zwinięte grupy; grupa z aktywną stroną jest domyślnie otwarta
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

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

  const handleLogout = async () => {
    const services = getFirebaseServices();
    if (services?.auth) {
      await signOut(services.auth);
    }
    router.push('/login');
  };

  const userName = currentUser?.email?.split('@')[0] ?? '';
  const role = getNavRole(isAdmin, isEditor);
  const [mainSection, ...groups] = getMenuSections(role);

  const renderItem = (item: MenuItem, nested = false) => {
    const Icon = item.icon;
    const isActive = isMenuItemActive(pathname, item);
    const label = t(item.shortLabel ?? item.label);
    return (
      <Link
        key={item.href}
        href={item.href}
        title={collapsed ? label : undefined}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'flex min-h-10 items-center gap-2.5 overflow-hidden rounded-xl px-2.5 text-[13px] transition-colors focus-visible:ring-white',
          collapsed && 'justify-center px-0',
          nested && !collapsed && 'pl-4',
          isActive
            ? 'bg-sidebar-accent font-bold text-sidebar-accent-foreground shadow-sm'
            : 'font-semibold text-white/90 hover:bg-white/10 hover:text-white'
        )}
      >
        <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={isActive ? 2.15 : 1.75} />
        {!collapsed && <span className="truncate whitespace-nowrap">{label}</span>}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        'hidden md:flex flex-col shrink-0 h-dvh text-sidebar-foreground transition-[width] duration-200 ease-in-out',
        collapsed ? 'w-[68px]' : 'w-[236px]'
      )}
    >
      {/* Brand */}
      <div
        className={cn(
          'flex-none flex h-20 items-center gap-3 overflow-hidden px-4',
          collapsed && 'justify-center px-0'
        )}
      >
        <BrandMark className="bg-white text-[#2a2b31]" />
        {!collapsed && (
          <div className="flex flex-col min-w-0">
            <span className="whitespace-nowrap font-heading text-base font-bold leading-none tracking-tight">
              Baza-ST
            </span>
          </div>
        )}
      </div>

      <ScrollArea className="flex-1 w-full py-3" type="scroll">
        <nav className="flex flex-col gap-0.5 px-2.5" aria-label={t('nav.mainNav')}>
          {mainSection?.items.map((item) => renderItem(item))}

          {groups.length > 0 && !collapsed && (
            <p className="px-2.5 pb-1 pt-4 text-[11px] font-semibold text-white/75">{t('nav.sectionMore')}</p>
          )}
          {groups.map((group) => {
            if (collapsed) {
              return (
                <div key={group.title} className="mt-2 flex flex-col gap-0.5 border-t border-white/25 pt-2">
                  {group.items.map((item) => renderItem(item))}
                </div>
              );
            }
            const open = openGroups[group.title] ?? group.items.some((item) => isMenuItemActive(pathname, item));
            return (
              <div key={group.title} className="flex flex-col gap-0.5">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenGroups((prev) => ({ ...prev, [group.title]: !open }))}
                  className="flex min-h-10 items-center gap-2 rounded-xl px-2.5 text-left text-[13px] font-semibold text-white/90 transition-colors hover:bg-white/10 focus-visible:ring-white"
                >
                  <ChevronRight className={cn('h-4 w-4 shrink-0 text-white/70 transition-transform', open && 'rotate-90')} />
                  <span className="truncate">{t(group.title)}</span>
                </button>
                {open && group.items.map((item) => renderItem(item, true))}
              </div>
            );
          })}
        </nav>
      </ScrollArea>

      <div className="flex-none space-y-1 p-2.5">
        {currentUser && (
          <div className={cn('flex items-center gap-2.5 px-1 py-1', collapsed && 'flex-col')}>
            <Initials name={userName.replace(/[._-]+/g, ' ')} className="bg-[#2a2b31]" />
            {!collapsed && (
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[13px] font-bold">{userName}</span>
                <span className="block truncate text-[11px] text-white/80">{t(ROLE_LABEL[currentUser.role])}</span>
              </span>
            )}
            <button
              type="button"
              onClick={handleLogout}
              aria-label={t('common.logout')}
              title={t('common.logout')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/15 transition-colors hover:bg-black/30 focus-visible:ring-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
        <button
          onClick={toggleCollapsed}
          title={collapsed ? t('nav.expand') : t('nav.collapse')}
          className={cn(
            'flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-white',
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
