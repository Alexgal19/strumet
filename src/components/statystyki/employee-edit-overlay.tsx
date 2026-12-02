'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { EmployeeForm } from '@/components/employee-form';
import type { AllConfig, Employee } from '@/lib/types';

import { t } from '@/lib/i18n';
export function EmployeeEditOverlay({
  isMobile,
  open,
  onOpenChange,
  employee,
  onSave,
  onTerminate,
  config,
}: {
  isMobile: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee | null;
  onSave: (employeeData: Employee) => Promise<void> | void;
  onTerminate: (id: string, fullName: string) => Promise<void> | void;
  config: AllConfig;
}) {
  return isMobile ? (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="h-[92dvh] p-0 flex flex-col rounded-t-2xl bg-background [&>button]:hidden"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-border shrink-0" aria-hidden="true" />
        <SheetHeader className="px-4 py-3 border-b border-border bg-card shrink-0 text-left">
          <SheetTitle className="text-lg font-bold tracking-tight">{t('stats.editEmployee')}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 custom-scrollbar">
          <EmployeeForm
            employee={employee}
            onSave={onSave}
            onCancel={() => onOpenChange(false)}
            onTerminate={onTerminate}
            config={config}
          />
        </div>
      </SheetContent>
    </Sheet>
  ) : (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="w-[calc(100vw-2rem)] max-w-5xl max-h-[92dvh] flex flex-col overflow-hidden rounded-2xl border-border bg-background p-0 shadow-2xl"
      >
        <DialogHeader className="shrink-0 border-b border-border bg-card px-6 py-4">
          <DialogTitle className="text-lg font-bold tracking-tight">{t('stats.editEmployee')}</DialogTitle>
        </DialogHeader>
        <div className="flex-grow overflow-y-auto p-5 custom-scrollbar">
          <EmployeeForm
            employee={employee}
            onSave={onSave}
            onCancel={() => onOpenChange(false)}
            onTerminate={onTerminate}
            config={config}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
