import React from 'react';
import { cn } from '@/lib/utils';

/** Sekcja listy: nagłówek z opcjonalną akcją po prawej i treść pod spodem. */
export function ListSection({ title, action, children, className, id }: {
  title: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id: string;
}) {
  return (
    <section aria-labelledby={id} className={cn('min-w-0 space-y-2', className)}>
      <div className="flex min-h-9 items-center justify-between gap-2 px-1">
        <h2 id={id} className="text-xl font-bold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Zgrupowane wiersze jak w iOS: jedna karta, cienkie linie między wierszami. */
export function ListGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card', className)}>{children}</div>;
}

/** Stałe kolory awatarów — ta sama osoba ma zawsze ten sam. */
const AVATAR_COLORS = ['bg-[#3f6e72]', 'bg-[#654c8f]', 'bg-[#8f4d5a]', 'bg-[#475f89]', 'bg-[#7d5a2b]', 'bg-[#4e6b45]'];

export function Initials({ name, className }: { name: string; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const hash = Array.from(name).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <span aria-hidden="true" className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white', AVATAR_COLORS[hash % AVATAR_COLORS.length], className)}>
      {initials}
    </span>
  );
}

const TONES = {
  red: 'bg-red-500/15 text-red-700 dark:text-red-400',
  yellow: 'bg-yellow-400/25 text-yellow-800 dark:text-yellow-300',
  green: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  blue: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
  orange: 'bg-orange-500/15 text-orange-700 dark:text-orange-400',
  gray: 'bg-secondary text-muted-foreground',
} as const;

export type ChipTone = keyof typeof TONES;

/** Nieruchoma plakietka statusu — zastępuje migające tła. */
export function StatusChip({ tone, children, className }: { tone: ChipTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', TONES[tone], className)}>
      {children}
    </span>
  );
}
