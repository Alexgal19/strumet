import React from 'react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
  /** Opisy są domyślnie ukryte; włącz tylko gdy tekst niesie informację (np. brak dostępu). */
  showDescription?: boolean;
  /** Krótka linia nad tytułem (np. data na pulpicie). */
  eyebrow?: string;
}

export function PageHeader({ title, description, children, className, icon, showDescription, eyebrow }: PageHeaderProps) {
  return (
    <header className={cn('mb-3 sm:mb-5 empty:hidden', className)}>
      <div className="flex flex-col md:flex-row md:flex-wrap md:items-end justify-between gap-2 sm:gap-4">
        <div className="min-w-0 flex items-center gap-3 md:shrink-0 md:max-w-full">
          {icon && (
            <span className="hidden md:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-foreground">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && <p className="text-[13px] font-semibold text-muted-foreground first-letter:uppercase">{eyebrow}</p>}
            {/* Tytuł strony — na mobile ukryty, bo duży tytuł pokazuje już górny pasek */}
            <h1 className="hidden md:block text-[28px] font-bold tracking-tight text-foreground leading-tight">
              {title}
            </h1>
            {description && showDescription && (
              <p className="text-sm text-muted-foreground mt-1 font-normal">
                {description}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 empty:hidden w-full sm:w-auto md:ml-auto">
          {children}
        </div>
      </div>
    </header>
  );
}
