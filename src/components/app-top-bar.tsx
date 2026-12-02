'use client';

import React, { useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import {
  Bell, RefreshCw, Trash2, Loader2, LogOut, ChevronRight, Search, ArrowLeft
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getFirebaseServices } from '@/lib/firebase';
import { ref, update } from 'firebase/database';
import { formatDistanceToNow } from 'date-fns';
import { runManualChecks } from '@/ai/flows/run-manual-checks';
import { useToast } from '@/hooks/use-toast';
import { useAppContext } from '@/context/app-context';
import { useHasMounted } from '@/hooks/use-mobile';
import { useI18n } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/i18n';
import { CommandMenu } from './command-menu';
import { ThemeToggle } from './theme-toggle';
import { LanguageToggle } from './language-toggle';
import { getPageTitleKey } from './app-navigation';
import { LocalVoiceDialog } from './local-voice-dialog';

function Notifications() {
  const { notifications } = useAppContext();
  const [isChecking, setIsChecking] = useState(false);
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const { toast } = useToast();
  const { t, dateLocale } = useI18n();
  const services = getFirebaseServices();
  const db = services?.db;

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleMarkAsRead = useCallback(async (id: string) => {
    if (!db) return;
    await update(ref(db, `notifications/${id}`), { read: true });
  }, [db]);

  const handleClearAll = useCallback(async () => {
    if (!db) return;
    const updates: Record<string, null> = {};
    notifications.forEach(n => { updates[`/notifications/${n.id}`] = null; });
    await update(ref(db), updates);
    setIsClearDialogOpen(false);
  }, [db, notifications]);

  const handleManualCheck = useCallback(async () => {
    setIsChecking(true);
    try {
      const result = await runManualChecks();
      toast({
        title: t('nav.checksDone'),
        description: t('nav.checksDoneDesc', { notifications: result.totalNotifications, emails: result.totalEmails }),
      });
    } catch {
      toast({ variant: 'destructive', title: t('common.error'), description: t('nav.checksFailed') });
    } finally {
      setIsChecking(false);
    }
  }, [toast, t]);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button aria-label={t('nav.notifications')} className="relative rounded-full p-2 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors min-w-[48px] min-h-[48px] flex items-center justify-center">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-0.5 -right-0.5 h-4 min-w-4 justify-center p-0 text-xs bg-emerald-500 text-white border-0">
              {unreadCount > 9 ? '9+' : unreadCount}
            </Badge>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="p-4">
          <h4 className="font-semibold text-sm">{t('nav.notifications')}</h4>
        </div>
        <Separator />
        <ScrollArea className="h-80">
          {notifications.length > 0 ? (
            notifications.map(notif => (
              <div
                key={notif.id}
                className="p-4 border-b text-sm cursor-pointer hover:bg-muted/50 active:bg-muted min-h-12"
                onClick={() => !notif.read && handleMarkAsRead(notif.id)}
              >
                <div className="flex items-start gap-3">
                  {!notif.read && <div className="h-2 w-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />}
                  <div className="flex-grow">
                    <p className="font-medium leading-tight">{notif.title}</p>
                    <p className="text-muted-foreground mt-1">{notif.message}</p>
                    <p className="text-xs text-muted-foreground/70 mt-2">
                      {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true, locale: dateLocale })}
                    </p>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center text-muted-foreground p-8 text-sm">{t('nav.noNotifications')}</div>
          )}
        </ScrollArea>
        <Separator />
        <div className="p-2 space-y-1">
          <Button variant="ghost" size="sm" className="w-full min-h-12" onClick={handleManualCheck} disabled={isChecking}>
            {isChecking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            {t('nav.runChecks')}
          </Button>
          {notifications.length > 0 && (
            <Button variant="ghost" size="sm" className="w-full min-h-12 text-destructive hover:text-destructive" onClick={() => setIsClearDialogOpen(true)}>
              <Trash2 className="mr-2 h-4 w-4" />
              {t('nav.clearAll')}
            </Button>
          )}
        </div>
      </PopoverContent>

      <AlertDialog open={isClearDialogOpen} onOpenChange={setIsClearDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('nav.clearAllTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('nav.clearAllDesc')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleClearAll}
            >
              {t('nav.deleteAll')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Popover>
  );
}

interface AppTopBarProps {
  pathname: string;
}

function getBreadcrumb(pathname: string): { parent: TranslationKey; parentHref: string; current: TranslationKey } | null {
  if (pathname.startsWith('/pracownicy/')) {
    return { parent: 'nav.aktywni', parentHref: '/aktywni', current: 'nav.editEmployee' };
  }
  if (pathname.startsWith('/szablony-email/')) {
    return { parent: 'nav.szablonyEmail', parentHref: '/szablony-email', current: 'nav.editTemplate' };
  }
  return null;
}

export function AppTopBar({ pathname }: AppTopBarProps) {
  const hasMounted = useHasMounted();
  const { isAdmin, isEditor } = useAppContext();
  const router = useRouter();
  const { t } = useI18n();

  const handleLogout = useCallback(async () => {
    const services = getFirebaseServices();
    if (services?.auth) {
      await signOut(services.auth);
    }
    router.push('/login');
  }, [router]);

  const [commandOpen, setCommandOpen] = useState(false);

  const isEditScreen = pathname.startsWith('/pracownicy/') || pathname.startsWith('/szablony-email/');

  const handleBack = useCallback(() => {
    router.push(pathname.startsWith('/szablony-email/') ? '/szablony-email' : '/aktywni');
  }, [router, pathname]);

  if (!hasMounted) return null;

  const breadcrumb = getBreadcrumb(pathname);
  // Dynamic page title for mobile top bar — Android pattern
  const titleKey = breadcrumb?.current ?? getPageTitleKey(pathname);
  const mobilePageTitle = titleKey ? t(titleKey) : 'Baza-ST';

  return (
    <>
      <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} />
      <div className="sticky top-0 z-30 w-full bg-card/90 backdrop-blur-md border-b border-border/80">
        {/* Desktop Top Bar */}
        <header className="hidden md:flex h-14 items-center px-6 gap-4 w-full">
          {breadcrumb ? (
            <nav className="flex items-center gap-2 text-sm flex-1 min-w-0">
              <Link href={breadcrumb.parentHref} className="text-muted-foreground hover:text-foreground transition-colors font-medium whitespace-nowrap">
                {t(breadcrumb.parent)}
              </Link>
              <ChevronRight className="h-4 w-4 text-muted-foreground/50 shrink-0" />
              <span className="text-foreground font-semibold truncate">{t(breadcrumb.current)}</span>
            </nav>
          ) : (
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <span className="text-sm font-semibold text-foreground truncate">{mobilePageTitle}</span>
            </div>
          )}

          <button
            onClick={() => setCommandOpen(true)}
            className="hidden lg:flex h-9 w-64 shrink-0 items-center gap-2 rounded-lg border border-border bg-background/80 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left text-[13px]">{t('common.search')}</span>
            <kbd className="pointer-events-none rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {(isAdmin || isEditor) && <Notifications />}
            {(isAdmin || isEditor) && <LocalVoiceDialog />}
            <Separator orientation="vertical" className="h-5 mx-1 bg-border" />
            <LanguageToggle />
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              className="h-9 w-9 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
              title={t('common.logout')}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Mobile top bar: contextual back or search, title and actions */}
        <header className="flex md:hidden h-14 items-center px-2 w-full gap-1">
          {isEditScreen ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              aria-label={t('common.back')}
              className="h-11 w-11 rounded-lg text-foreground shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          ) : (isAdmin || isEditor) ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCommandOpen(true)}
              aria-label={t('nav.searchSections')}
              className="h-11 w-11 rounded-lg text-foreground shrink-0"
            >
              <Search className="h-5 w-5" />
            </Button>
          ) : null}

          {/* Dynamic page title — Android pattern (no brand logo on inner pages) */}
          <span className="flex-1 font-heading text-[15px] font-bold tracking-tight truncate px-1">
            {mobilePageTitle}
          </span>

          <div className="flex items-center gap-0.5 shrink-0">
            {(isAdmin || isEditor) && <Notifications />}
            {(isAdmin || isEditor) && <span className="[&_button]:min-h-11 [&_button]:min-w-11"><LocalVoiceDialog /></span>}
            <span className="[&_button]:min-h-11 [&_button]:min-w-11"><LanguageToggle /></span>
            <span className="[&_button]:min-h-11 [&_button]:min-w-11"><ThemeToggle /></span>
          </div>
        </header>
      </div>
    </>
  );
}
