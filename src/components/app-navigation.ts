import type React from 'react';
import {
  Users, BarChart3, CalendarClock, UserX, CalendarDays, Shirt,
  CreditCard, Fingerprint, FileWarning, Settings, LayoutDashboard,
  Mail, History, LayoutGrid, Car, NotebookPen, CalendarRange,
  CalendarCheck, UserPlus, ArrowLeftRight, FileSpreadsheet,
} from 'lucide-react';
import type { TranslationKey } from '@/lib/i18n';

export interface MenuItem {
  href: string;
  icon: React.ElementType;
  /** Klucz tłumaczenia — wyświetlaj przez t(item.label). */
  label: TranslationKey;
  shortLabel?: TranslationKey;
  primary?: boolean;
  /** Bez własnej pozycji w menu (dostępne z innego ekranu i z wyszukiwarki). */
  hidden?: boolean;
  /** Dodatkowe adresy, przy których ta pozycja też jest podświetlona. */
  also?: string[];
}

export interface NavSection {
  /** Klucz tłumaczenia — wyświetlaj przez t(section.title). */
  title: TranslationKey;
  items: MenuItem[];
  /** Sekcja widoczna tylko dla administratora (np. System). */
  adminOnly?: boolean;
}

/**
 * One list powers the sidebar, mobile navigation, search and page titles.
 *
 * Układ: 4 pozycje na pierwszym planie (dolny pasek telefonu), reszta w „Więcej”
 * pogrupowana tematycznie, ustawienia w „System” (tylko admin).
 * „Zwolnieni” nie mają osobnej pozycji w menu — przełącza się na nich z ekranu „Pracownicy”.
 *
 * Adresy celowo bez pozycji w menu (strony szczegółowe, nie są listami):
 *  - /pracownicy/[id]  - karta pracownika, otwierana z listy Aktywni / Zwolnieni.
 *  - /login, /register - ekrany logowania poza układem aplikacji.
 */
export const NAV_SECTIONS: NavSection[] = [
  { title: 'nav.sectionMain', items: [
    { href: '/pulpit', icon: LayoutDashboard, label: 'nav.pulpit', primary: true },
    { href: '/aktywni', icon: Users, label: 'nav.aktywni', shortLabel: 'nav.aktywniShort', primary: true, also: ['/zwolnieni', '/pracownicy'] },
    { href: '/zwolnieni', icon: UserX, label: 'nav.zwolnieni', shortLabel: 'nav.aktywniShort', hidden: true },
    { href: '/odwiedzalnosc', icon: CalendarDays, label: 'nav.odwiedzalnosc', primary: true },
    { href: '/harmonogram', icon: CalendarClock, label: 'nav.harmonogram', primary: true },
  ] },
  { title: 'nav.groupCases', items: [
    { href: '/terminy', icon: CalendarCheck, label: 'nav.terminy' },
    { href: '/kalendarz', icon: CalendarRange, label: 'nav.kalendarz' },
    { href: '/notatki', icon: NotebookPen, label: 'nav.notatki' },
    { href: '/odciski-palcow', icon: Fingerprint, label: 'nav.odciskiPalcow' },
    { href: '/karty-obiegowe', icon: CreditCard, label: 'nav.kartyObiegowe' },
    { href: '/brak-logowania', icon: FileWarning, label: 'nav.brakLogowania' },
  ] },
  { title: 'nav.groupResources', items: [
    { href: '/szafki', icon: LayoutGrid, label: 'nav.szafki' },
    { href: '/wydawanie-odziezy', icon: Shirt, label: 'nav.odziez' },
    { href: '/wydawanie-odziezy-nowi', icon: Shirt, label: 'nav.odziezNowi' },
    { href: '/auta', icon: Car, label: 'nav.auta' },
  ] },
  { title: 'nav.groupReports', items: [
    { href: '/statystyki', icon: BarChart3, label: 'nav.statystyki' },
    { href: '/rekrutacja', icon: UserPlus, label: 'nav.rekrutacja' },
    { href: '/porownanie-enova', icon: FileSpreadsheet, label: 'nav.porownanieEnova' },
  ] },
  { title: 'nav.sectionSystem', adminOnly: true, items: [
    { href: '/konfiguracja', icon: Settings, label: 'nav.konfiguracja' },
    { href: '/szablony-email', icon: Mail, label: 'nav.szablonyEmail' },
    { href: '/historia-email', icon: History, label: 'nav.historiaEmail' },
    { href: '/kolejnosc-nazwisk', icon: ArrowLeftRight, label: 'nav.kolejnoscNazwisk' },
  ] },
];

export const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((section) => section.items);
export const GUEST_VIEWS = ['/harmonogram'];

export type NavRole = 'admin' | 'editor' | 'guest';
export function getNavRole(isAdmin: boolean, isEditor: boolean): NavRole {
  return isAdmin ? 'admin' : isEditor ? 'editor' : 'guest';
}
export function getVisibleSections(role: NavRole): NavSection[] {
  if (role === 'admin') return NAV_SECTIONS;
  if (role === 'editor') return NAV_SECTIONS.filter((section) => !section.adminOnly);
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => GUEST_VIEWS.includes(item.href)),
  })).filter((section) => section.items.length > 0);
}
export function getPrimaryItems(role: NavRole): MenuItem[] {
  if (role === 'guest') return ALL_NAV_ITEMS.filter((item) => GUEST_VIEWS.includes(item.href));
  return ALL_NAV_ITEMS.filter((item) => item.primary);
}
/** Czy pozycję menu podświetlić dla danego adresu (uwzględnia ekrany podrzędne, np. „Zwolnieni”). */
export function isMenuItemActive(pathname: string, item: MenuItem): boolean {
  return [item.href, ...(item.also ?? [])].some((href) => isNavItemActive(pathname, href));
}
/** Sekcje menu bez pozycji ukrytych. */
export function getMenuSections(role: NavRole): NavSection[] {
  return getVisibleSections(role).map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.hidden),
  }));
}
export function isNavItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
/** Klucz tłumaczenia tytułu strony; null = brak pozycji w menu (pokaż nazwę aplikacji). */
export function getPageTitleKey(pathname: string): TranslationKey | null {
  const item = ALL_NAV_ITEMS.find((i) => isNavItemActive(pathname, i.href));
  if (!item) return null;
  return item.shortLabel ?? item.label;
}
