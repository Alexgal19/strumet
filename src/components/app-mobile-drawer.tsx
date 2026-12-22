'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { signOut } from 'firebase/auth';
import { ChevronRight, Languages, LogIn, LogOut, Mic, Moon, Search, Sun } from 'lucide-react';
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

import { getMenuSections, getNavRole, getVisibleSections, isNavItemActive } from './app-navigation';

interface AppMobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  /** Otwiera asystenta „Zapytaj o dane” po zamknięciu menu. */
  onAskData: () => void;
}

const normalize = (value: string) =>
  value.trim().toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const ROW = 'flex min-h-[50px] w-full items-center gap-3 px-3 text-left text-[15px] transition-colors active:bg-muted';

/** Grupa wierszy jak w ustawieniach iOS: biała karta, linie między wierszami. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-5 last:mb-0">
      <h3 className="px-3 pb-1.5 text-[13px] font-semibold text-muted-foreground">{title}</h3>
      <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">{children}</div>
    </section>
  );
}

function RowIcon({ icon: Icon, active }: { icon: React.ElementType; active?: boolean }) {
  return (
    <span className={cn('flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg text-white', active ? 'bg-primary' : 'bg-zinc-500')}>
      <Icon className="h-[17px] w-[17px]" />
    </span>
  );
}

/**
 * Mobilne menu „Więcej” — dolny sheet z pozycjami pogrupowanymi tematycznie
 * oraz ustawieniami (język, motyw, asystent, wylogowanie).
 */
export function AppMobileDrawer({ open, onOpenChange, pathname, onAskData }: AppMobileDrawerProps) {
  const { isAdmin, isEditor } = useAppContext();
  const { t, locale, setLocale } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();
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
  const role = getNavRole(isAdmin, isEditor);
  const needle = normalize(query);
  // Bez wyszukiwania pomijamy pozycje z dolnego paska; przy wyszukiwaniu pokazujemy wszystko
  const sections = (needle ? getVisibleSections(role) : getMenuSections(role))
    .map((section) => ({
      ...section,
      items: section.items.filter((item) =>
        needle ? normalize(`${t(item.label)} ${t(section.title)}`).includes(needle) : !item.primary
      ),
    }))
    .filter((section) => section.items.length > 0);

  const ThemeIcon = resolvedTheme === 'dark' ? Sun : Moon;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="bottom"
        // bez autofocusu — na telefonie nie wyskakuje klawiatura po otwarciu menu
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="flex flex-col h-[min(85dvh,760px)] bg-background p-0 rounded-t-2xl [&>button]:flex [&>button]:h-11 [&>button]:w-11 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-muted-foreground/30 shrink-0" aria-hidden="true" />
        <SheetHeader className="px-4 pb-2 pt-2 pr-14 text-left shrink-0">
          <SheetTitle className="text-2xl font-bold tracking-tight">{t('nav.more')}</SheetTitle>
        </SheetHeader>

        {!isGuest && (
          <div className="relative px-4 pb-1 shrink-0">
            <Search className="absolute left-7 top-[13px] h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('nav.findSection')}
              aria-label={t('nav.findSectionLabel')}
              className="h-11 w-full rounded-xl bg-secondary pl-10 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            />
          </div>
        )}
        <ScrollArea className="flex-1 min-h-0">
          <div className="px-4 py-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {sections.length === 0 && needle && <p className="px-2 py-6 text-sm text-muted-foreground">{t('nav.noSection')}</p>}
            {sections.map((section) => (
              <Group key={section.title} title={t(section.title)}>
                {section.items.map((item) => {
                  const isActive = isNavItemActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => { onOpenChange(false); setQuery(''); }}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(ROW, isActive && 'font-semibold')}
                    >
                      <RowIcon icon={item.icon} active={isActive} />
                      <span className="flex-1 truncate">{t(item.label)}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
                    </Link>
                  );
                })}
              </Group>
            ))}

            {!needle && (
              <Group title={t('nav.appearance')}>
                {!isGuest && (
                  <button type="button" className={ROW} onClick={() => { onOpenChange(false); onAskData(); }}>
                    <RowIcon icon={Mic} />
                    <span className="flex-1">{t('dialogs.askAboutData')}</span>
                  </button>
                )}
                <button type="button" className={ROW} onClick={() => setLocale(locale === 'pl' ? 'en' : 'pl')}>
                  <RowIcon icon={Languages} />
                  <span className="flex-1">{t('nav.switchLanguage')}</span>
                </button>
                <button type="button" className={ROW} onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
                  <RowIcon icon={ThemeIcon} />
                  <span className="flex-1">{resolvedTheme === 'dark' ? t('common.lightMode') : t('common.darkMode')}</span>
                </button>
              </Group>
            )}

            {!needle && (
              <div className="overflow-hidden rounded-2xl border border-border bg-card">
                {isGuest ? (
                  <button type="button" className={cn(ROW, 'justify-center font-semibold text-primary')} onClick={() => { onOpenChange(false); router.push('/login'); }}>
                    <LogIn className="h-5 w-5" />
                    {t('nav.loginLong')}
                  </button>
                ) : (
                  <button type="button" className={cn(ROW, 'justify-center font-semibold text-destructive')} onClick={handleLogout}>
                    <LogOut className="h-5 w-5" />
                    {t('common.logout')}
                  </button>
                )}
              </div>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
