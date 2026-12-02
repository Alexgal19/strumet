"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight, CalendarCheck2, Download, Loader2, Share, PlusSquare, ShieldCheck, User, Users } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { getFirebaseServices } from "@/lib/firebase";
import { signInWithEmailAndPassword, type Auth } from "firebase/auth";
import { useI18n } from "@/lib/i18n";
import { LanguageToggle } from "@/components/language-toggle";
import { BrandMark } from "@/components/app-sidebar";


interface BeforeInstallPromptEvent extends Event {
  readonly platforms: Array<string>;
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed',
    platform: string
  }>;
  prompt(): Promise<void>;
}

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [auth, setAuth] = useState<Auth | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isIOSOpen, setIsIOSOpen] = useState(false);

  useEffect(() => {
    async function initFirebase() {
      try {
        const firebaseServices = getFirebaseServices();
        if (!firebaseServices) {
          throw new Error("Firebase services are not initialized.");
        }
        const { auth: firebaseAuth } = firebaseServices;
        setAuth(firebaseAuth);
      } catch (e: any) {
        setError(e.message || "Failed to initialize Firebase services.");
        toast({
          variant: "destructive",
          title: t('auth.criticalError'),
          description: e.message || t('auth.firebaseFailed'),
        })
      } finally {
        setIsLoading(false);
      }
    }
    initFirebase();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // Check for iOS
    const iosCheck = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(iosCheck);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, [toast]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) {
      setError(t('auth.authNotReady'));
      return;
    }
    setError('');
    setIsLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      toast({ title: t('common.success'), description: t('auth.loggedIn') });
      router.push("/");
    } catch (error: any) {
      let errorMessage = t('auth.loginError');
      // Simplified error handling
      if (error.code) {
        switch (error.code) {
          case 'auth/user-not-found':
          case 'auth/wrong-password':
          case 'auth/invalid-credential':
            errorMessage = t('auth.wrongCredentials');
            break;
          case 'auth/invalid-email':
            errorMessage = t('auth.invalidEmail');
            break;
          default:
            errorMessage = error.message || errorMessage;
            break;
        }
      }
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInstallClick = async () => {
    if (isIOS) {
      setIsIOSOpen(true);
      return;
    }

    if (!deferredPrompt) {
      toast({
        variant: 'destructive',
        title: t('common.error'),
        description: t('auth.installUnavailable'),
      });
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      toast({ title: t('common.success'), description: t('auth.installed') });
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="relative flex min-h-dvh w-full bg-background">
      {/* Left Architectural Brand Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] flex-col justify-between bg-[#0b101b] text-slate-100 p-10 xl:p-14 relative overflow-hidden border-r border-slate-800/80">
        {/* Subtle technical grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <BrandMark className="h-10 w-10 bg-slate-100 text-[#0b101b]" />
          <div>
            <p className="font-heading text-lg font-bold tracking-tight text-white leading-none">
              Baza<span className="text-[#4684e2]">-ST</span>
            </p>
            <p className="mt-1 text-xs font-medium text-slate-400">Strumet Kadry</p>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <h2 className="font-heading text-3xl xl:text-4xl font-bold tracking-tight text-white leading-[1.15]">
            {t('auth.subtitle')}
          </h2>
          <div className="space-y-4 pt-2 border-t border-slate-800">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#4684e2]/15 text-[#4684e2]">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">Kartoteka i certyfikaty</p>
                <p className="text-xs text-slate-400 mt-0.5">Pełna ewidencja pracowników, szafek, odzieży i skanów uprawnień.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#4684e2]/15 text-[#4684e2]">
                <CalendarCheck2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">Obsada i harmonogram</p>
                <p className="text-xs text-slate-400 mt-0.5">Kontrola braków na działach, urlopów oraz planowanych przyjęć.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-400/15 text-slate-300">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">Terminy i legalizacja</p>
                <p className="text-xs text-slate-400 mt-0.5">Automatyczne przypomnienia o kończących się umowach i odciskach.</p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          Strumet Sp. z o.o. · Wewnętrzny system operacyjny
        </p>
      </div>

      {/* Right Login Form Panel */}
      <div className="relative flex flex-1 flex-col items-center justify-center p-4 sm:p-8">
        <div className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] z-20">
          <LanguageToggle />
        </div>

        <div className="w-full max-w-sm sm:max-w-[400px]">
          <Card className="w-full border border-border/80 bg-card shadow-lg rounded-2xl">
            <CardHeader className="space-y-3 pb-5">
              <div className="flex items-center gap-3 lg:hidden">
                <BrandMark className="h-10 w-10" />
                <div>
                  <CardTitle className="text-xl font-bold tracking-tight">
                    Baza<span className="text-primary">-ST</span>
                  </CardTitle>
                  <CardDescription className="text-xs">{t('auth.subtitle')}</CardDescription>
                </div>
              </div>
              <div className="hidden lg:block space-y-1">
                <CardTitle className="text-2xl font-bold tracking-tight">{t('auth.login')}</CardTitle>
                <CardDescription className="text-sm">{t('auth.subtitle')}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('auth.email')}</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="email@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    className="h-11"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('auth.password')}</Label>
                  <Input
                    id="password"
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    className="h-11"
                  />
                </div>
                {error && (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/25 text-sm font-medium text-destructive">
                    {error}
                  </div>
                )}
                <Button
                  type="submit"
                  className="w-full h-11 text-sm font-semibold"
                  disabled={isLoading}
                >
                  {isLoading ? <Loader2 className="animate-spin" /> : (
                    <>
                      <span>{t('auth.login')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-[11px] font-medium uppercase tracking-wider">
                  <span className="bg-card px-2.5 text-muted-foreground">{t('auth.or')}</span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full h-11"
                onClick={() => router.push('/harmonogram')}
              >
                <User className="mr-2 h-4 w-4" />
                {t('auth.guest')}
              </Button>

              <div className="text-center text-sm">
                <span className="text-muted-foreground">{t('auth.noAccount')} </span>
                <Link href="/register" className="text-primary hover:underline font-semibold">
                  {t('auth.register')}
                </Link>
              </div>

              {(deferredPrompt || isIOS) && (
                <div className="pt-1">
                  <Button variant="secondary" className="w-full h-11" onClick={handleInstallClick}>
                    <Download className="mr-2 h-4 w-4" />
                    {t('auth.install')}
                  </Button>
                </div>
              )}

            <Dialog open={isIOSOpen} onOpenChange={setIsIOSOpen}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>{t('auth.iosTitle')}</DialogTitle>
                  <DialogDescription>
                    {t('auth.iosIntro')}
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col space-y-4 py-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                      <Share className="h-5 w-5" />
                    </div>
                    <div className="text-sm">
                      {t('auth.ios1a')} <span className="font-semibold">{t('auth.ios1b')}</span> {t('auth.ios1c')}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                      <PlusSquare className="h-5 w-5" />
                    </div>
                    <div className="text-sm">
                      {t('auth.ios2a')} <span className="font-semibold">{t('auth.ios2b')}</span>{t('auth.ios2c')}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                      <span className="font-bold">3</span>
                    </div>
                    <div className="text-sm">
                      {t('auth.ios3a')} <span className="font-semibold">{t('auth.ios3b')}</span> {t('auth.ios3c')}
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
        </div>
      </div>
    </div>
  );
}
