'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { LogOut, LogIn, Search } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useAppContext } from '@/context/app-context';
import { getFirebaseServices } from '@/lib/firebase';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useI18n } from '@/lib/i18n';

import { getNavRole, getVisibleSections, isNavItemActive } from './app-navigation';
import { BrandMark } from './app-sidebar';

interface AppMobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
}

/**
 * Mobilne menu — dolny sheet (strefa kciuka) z nawigacją pogrupowaną
 * w sekcje, analogicznie do sidebaru na desktopie.
 */
export function AppMobileDrawer({ open, onOpenChange, pathname }: AppMobileDrawerProps) {
  const { isAdmin, isEditor } = useAppContext();
  const { t } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState('');

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen) setQuery('');
  };

  const handleLogout = async () => {
    onOpenChange(false);
    const services = getFirebaseServices();
    if (services?.auth) {
      await signOut(services.auth);
    }
    router.push('/login');
  };

  const isGuest = !isAdmin && !isEditor;
  const normalizedQuery = query.trim().toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sections = getVisibleSections(getNavRole(isAdmin, isEditor))
    .map((section) => ({
      ...section,
      items: section.items.filter((item) =>
        `${t(item.label)} ${t(section.title)}`.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(normalizedQuery)
      ),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="bottom"
        className="flex flex-col h-[min(85dvh,760px)] bg-background p-0 rounded-t-2xl [&>button]:flex [&>button]:h-11 [&>button]:w-11 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-lg"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-border shrink-0" aria-hidden="true" />
        <SheetHeader className="px-4 py-3 pr-14 border-b border-border/80 text-left flex flex-row items-center gap-3 shrink-0">
          <BrandMark />
          <div className="flex flex-col">
            <SheetTitle className="text-base font-bold leading-none">
              Baza<span className="text-primary">-ST</span>
            </SheetTitle>
            <span className="mt-1 text-[11px] font-medium text-muted-foreground leading-none">
              Strumet Kadry
            </span>
          </div>
        </SheetHeader>

        {!isGuest && (
          <div className="relative px-4 pt-3 shrink-0">
            <Search className="absolute left-7 top-[25px] h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('nav.findSection')}
              aria-label={t('nav.findSectionLabel')}
              className="h-11 w-full rounded-lg border border-input bg-card pl-10 pr-4 text-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
            />
          </div>
        )}
        <ScrollArea className="flex-1 min-h-0">
          <div className="px-4 py-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {sections.length === 0 && <p className="px-2 py-6 text-sm text-muted-foreground">{t('nav.noSection')}</p>}
            {sections.map((section) => (
              <div key={section.title} className="mb-4 last:mb-0">
                <p className="px-1 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/70">
                  {t(section.title)}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = isNavItemActive(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => { onOpenChange(false); setQuery(''); }}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex items-center gap-2.5 min-h-[48px] px-3 py-2 rounded-xl border transition-colors',
                          isActive
                            ? 'border-primary/40 bg-primary/10 text-primary font-semibold'
                            : 'border-border/80 bg-card text-foreground font-medium hover:bg-muted/70'
                        )}
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" />
                        <span className="text-[13px] leading-tight">{t(item.label)}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <div className="p-4 border-t pb-[calc(1rem+env(safe-area-inset-bottom))] shrink-0">
          {isGuest ? (
            <button
              onClick={() => {
                onOpenChange(false);
                router.push('/login');
              }}
              className="flex items-center gap-4 px-3 min-h-[48px] w-full rounded-2xl text-primary hover:bg-primary/10 transition-colors font-medium"
            >
              <LogIn className="h-5 w-5" />
              <span>{t('nav.loginLong')}</span>
            </button>
          ) : (
            <button
              onClick={handleLogout}
              className="flex items-center gap-4 px-3 min-h-[48px] w-full rounded-2xl text-destructive hover:bg-destructive/10 transition-colors font-medium"
            >
              <LogOut className="h-5 w-5" />
              <span>{t('common.logout')}</span>
            </button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
