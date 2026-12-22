'use client';

import React, { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { ExportAction } from '@/components/employees-export';
import { useI18n } from '@/lib/i18n';

const itemClass = 'w-full justify-start min-h-12 md:min-h-9';

export function ListMenuLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">{children}</div>;
}

export function ListMenuDivider() {
  return <div className="my-1 h-px bg-border" />;
}

export function ListMenuExports({ actions, close }: { actions: ExportAction[]; close: () => void }) {
  const { t } = useI18n();
  return (
    <>
      <ListMenuLabel>{t('employee.exportMenu')}</ListMenuLabel>
      {actions.map(({ key, label, icon: Icon, run, disabled }) => (
        <Button key={key} variant="ghost" className={itemClass} disabled={disabled} onClick={() => { close(); run(); }}>
          <Icon className="mr-2 h-4 w-4" />
          {label}
        </Button>
      ))}
    </>
  );
}

/** Przycisk „⋯” z dodatkowymi akcjami listy. */
export function ListMenu({ children }: { children: (close: () => void) => React.ReactNode }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary" size="icon" aria-label={t('employee.moreOptions')} title={t('employee.moreOptions')} className="h-10 w-10 shrink-0 rounded-xl">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex max-h-[70dvh] w-64 flex-col gap-1 overflow-y-auto p-2" align="end">
        {children(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  );
}
