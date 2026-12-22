'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAppContext } from '@/context/app-context';
import AppBottomNav from '@/components/app-bottom-nav';
import { GUEST_VIEWS } from '@/components/app-navigation';
import { AppSidebar } from '@/components/app-sidebar';
import { AppTopBar } from '@/components/app-top-bar';
import { AppMobileDrawer } from '@/components/app-mobile-drawer';
import { useIsMobile } from '@/hooks/use-mobile';

function ClientSidebar() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return <AppSidebar />;
}

function ClientBottomNav({ pathname, onOpenMenu }: { pathname: string; onOpenMenu: () => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return <AppBottomNav pathname={pathname} onOpenMenu={onOpenMenu} />;
}

function ClientMobileDrawer({
  pathname,
  open,
  onOpenChange,
  onAskData,
}: {
  pathname: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAskData: () => void;
}) {
  const isMobile = useIsMobile();
  if (!isMobile) return null;
  return (
    <AppMobileDrawer
      open={open}
      onOpenChange={onOpenChange}
      pathname={pathname}
      onAskData={onAskData}
    />
  );
}

export const AppShell = React.memo(function AppShell({ children }: { children: React.ReactNode }) {
  const { isLoading, currentUser } = useAppContext();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const isAuthPage = pathname === '/login' || pathname === '/register';
  // Publiczna strona dostępna bez logowania (wyświetlana gościom zamiast przekierowania)
  const isPublicPage = pathname === '/harmonogram';

  useEffect(() => {
    if (!isLoading && !currentUser && !isAuthPage && !isPublicPage) {
      router.push('/harmonogram');
    }
  }, [isLoading, currentUser, isAuthPage, isPublicPage, router]);

  // Gość ma dostęp tylko do swoich ekranów, także po wpisaniu adresu ręcznie
  const isGuest = !!currentUser && currentUser.role !== 'admin' && currentUser.role !== 'editor';
  const isForbidden = isGuest && !isAuthPage && !GUEST_VIEWS.includes(pathname);
  useEffect(() => {
    if (isForbidden) router.replace(GUEST_VIEWS[0]);
  }, [isForbidden, router]);

  if (isAuthPage) {
    return (
      <main className="h-dvh w-full bg-background">
        {children}
      </main>
    );
  }

  return (
    <div className="app-frame flex h-dvh w-full overflow-hidden text-foreground">
      <ClientSidebar />

      {/* Komputer: kremowy panel wsunięty w pomarańczową ramę. Telefon: rama to nagłówek, treść to arkusz pod nim. */}
      <div className="flex h-dvh w-full min-w-0 flex-1 flex-col md:my-3 md:mr-3 md:h-auto md:overflow-hidden md:rounded-[28px] md:bg-background md:shadow-xl">
        <AppTopBar pathname={pathname} voiceOpen={voiceOpen} onVoiceOpenChange={setVoiceOpen} />
        {/* Tło arkusza jest poza <main>, żeby animacja wejścia strony nie odsłaniała ramy */}
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-t-[24px] bg-background md:rounded-none">
          <main className={`flex-1 overflow-y-auto overflow-x-hidden p-3 pt-4 md:p-4 md:pb-4 z-0 relative w-full page-enter ${pathname.startsWith('/pracownicy/') || pathname.startsWith('/szablony-email/') ? 'pb-4' : 'pb-[calc(5.25rem+env(safe-area-inset-bottom))]'}`}>
            {isForbidden ? null : children}
          </main>
        </div>
        <ClientBottomNav
          pathname={pathname}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />
      </div>

      <ClientMobileDrawer
        pathname={pathname}
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
        // okno asystenta otwieramy dopiero po zamknięciu menu, żeby dwa dialogi się nie nałożyły
        onAskData={() => window.setTimeout(() => setVoiceOpen(true), 350)}
      />
    </div>
  );
});
