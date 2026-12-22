'use client';

import React, { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from '@/components/ui/button';
import { RotateCcw, Printer, CheckCheck } from 'lucide-react';
import type { Employee, ClothingIssuance } from '@/lib/types';
import { ClothingIssuancePrintForm } from '@/components/clothing-issuance-print-form';
import { PageHeader } from '@/components/page-header';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from '@/hooks/use-mobile';
import { TerminatedExcelImportButton } from '@/components/terminated-excel-import-button';
import { useAppContext } from '@/context/app-context';
import { useEmployees } from '@/hooks/use-employees';
import { useI18n, rich } from '@/lib/i18n';
import { EmployeesSwitch } from '@/components/employees-switch';
import { EmployeeTable } from '../employees/employee-table';
import { ExportButton, useEmployeeExports } from '@/components/employees-export';
import { ListMenu, ListMenuDivider, ListMenuExports, ListMenuLabel } from '@/components/list-menu';
import { EmployeeForm } from '@/components/employee-form';
import { EmployeeTimeline } from '@/components/employee-timeline';
import { LegalizationEmailDialog } from '@/components/legalization-email-dialog';

const exportColumns = [
  { key: 'fullName' as keyof Employee, name: 'Nazwisko i imię' },
  { key: 'hireDate' as keyof Employee, name: 'Data zatrudnienia' },
  { key: 'terminationDate' as keyof Employee, name: 'Data zwolnienia' },
  { key: 'terminationReason' as keyof Employee, name: 'Powód zwolnienia' },
  { key: 'jobTitle' as keyof Employee, name: 'Stanowisko' },
  { key: 'department' as keyof Employee, name: 'Dział' },
  { key: 'manager' as keyof Employee, name: 'Kierownik' },
  { key: 'cardNumber' as keyof Employee, name: 'Nr karty' },
  { key: 'nationality' as keyof Employee, name: 'Narodowość' },
];

export default function ZwolnieniPage() {
  const { config, isLoading: isContextLoading, handleRestoreEmployee, handleRestoreAllTerminatedEmployees, handleDeleteEmployeePermanently, handleSaveEmployee, handleSetViberSent } = useAppContext();
  const { t } = useI18n();
  const { employees: terminatedEmployees, isLoading: isEmployeesLoading } = useEmployees('zwolniony');
  const isMobile = useIsMobile();

  const [restoringEmployee, setRestoringEmployee] = useState<Employee | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [clothingPrintData, setClothingPrintData] = useState<{ employee: Employee; issuance: ClothingIssuance } | null>(null);
  const [legalizationEmployee, setLegalizationEmployee] = useState<Employee | null>(null);
  // Potwierdzenia renderowane poza menu — zamknięcie menu ich nie usuwa.
  const [confirmAll, setConfirmAll] = useState<'viber' | 'restore' | null>(null);
  const clothingPrintRef = React.useRef<HTMLDivElement>(null);

  const handlePrintClothingIssuance = (employee: Employee, issuance: ClothingIssuance) => {
    setClothingPrintData({ employee, issuance });
  };

  const handleDoPrint = () => {
    document.body.classList.add('printing');
    requestAnimationFrame(() => {
      window.print();
      document.body.classList.remove('printing');
    });
  };

  const onRestoreEmployee = async (employeeId: string, employeeFullName: string) => {
    console.log('[zwolnieni] onRestoreEmployee called:', { employeeId, employeeFullName });
    const result = await handleRestoreEmployee(employeeId, employeeFullName);
    console.log('[zwolnieni] handleRestoreEmployee result:', result);
  };

  const onDeletePermanently = async (id: string) => {
    await handleDeleteEmployeePermanently(id);
  };

  const handleToggleViberSent = React.useCallback((employee: Employee) => {
    void handleSetViberSent([employee.id], !employee.viberSent);
  }, [handleSetViberSent]);

  const viberPendingIds = React.useMemo(
    () => terminatedEmployees.filter(e => !e.viberSent).map(e => e.id),
    [terminatedEmployees]
  );

  const exports = useEmployeeExports({
    employees: terminatedEmployees,
    columns: exportColumns,
    fileName: 'zwolnieni_pracownicy',
  });

  const bulkItems = (close: () => void) => (
    <>
      <ListMenuLabel>{t('employee.importAndBulk')}</ListMenuLabel>
      <div className="[&>button]:w-full [&>button]:justify-start">
        <TerminatedExcelImportButton />
      </div>
      <Button
        variant="ghost"
        className="w-full justify-start min-h-12 md:min-h-9 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-500/10 dark:text-emerald-400"
        disabled={viberPendingIds.length === 0}
        onClick={() => { close(); setConfirmAll('viber'); }}
      >
        <CheckCheck className="mr-2 h-4 w-4" />
        {t('employee.viberMarkAll')}
      </Button>
      <Button variant="ghost" className="w-full justify-start min-h-12 md:min-h-9" onClick={() => { close(); setConfirmAll('restore'); }}>
        <RotateCcw className="mr-2 h-4 w-4" />
        {t('employee.restoreAll')}
      </Button>
    </>
  );

  const handleEditEmployee = (employee: Employee) => {
    setEditingEmployee(employee);
  };

  return (
    <div className="flex h-full flex-col px-4 pt-4 md:px-6 md:pt-5">
      <PageHeader
        title={t('nav.aktywniShort')}
      >
        <EmployeesSwitch className="w-full md:mr-2 md:w-auto" />
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <ExportButton actions={exports.actions} />
          <ListMenu>{bulkItems}</ListMenu>
        </div>
      </PageHeader>

      <div className="flex flex-col flex-grow min-h-0">
        <EmployeeTable
          data={terminatedEmployees}
          isLoading={isContextLoading || isEmployeesLoading}
          status="zwolniony"
          config={config}
          onEdit={(employee) => {
            console.log('Row clicked - editing employee:', employee.id, employee.fullName);
            handleEditEmployee(employee);
          }}
          onRestore={setRestoringEmployee}
          onToggleViberSent={handleToggleViberSent}
          onDelete={setDeletingEmployee}
          onLegalizationEmail={setLegalizationEmployee}
          exportColumns={exportColumns}
          exportFileName="zwolnieni_pracownicy"
          toolbarActions={
            <ListMenu>
              {(close) => (
                <>
                  <ListMenuExports actions={exports.actions} close={close} />
                  <ListMenuDivider />
                  {bulkItems(close)}
                </>
              )}
            </ListMenu>
          }
          initialSorting={[{ id: 'terminationDate', desc: true }]}
        />
      </div>

      <AlertDialog open={confirmAll !== null} onOpenChange={(open) => !open && setConfirmAll(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('employee.areYouSure')}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAll === 'viber'
                ? t('employee.viberMarkAllDesc', { count: viberPendingIds.length })
                : t('employee.restoreAllDesc')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (confirmAll === 'viber') void handleSetViberSent(viberPendingIds, true);
              else void handleRestoreAllTerminatedEmployees();
            }}>
              {t('employee.continue')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!restoringEmployee} onOpenChange={(open) => !open && setRestoringEmployee(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('employee.areYouSure')}</AlertDialogTitle>
            <AlertDialogDescription>
              {rich(t('employee.restoreEmployeeDesc'), { name: <strong>{restoringEmployee?.fullName}</strong> })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRestoringEmployee(null)}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={async (e) => {
              e.preventDefault();
              if (restoringEmployee) {
                await onRestoreEmployee(restoringEmployee.id, restoringEmployee.fullName);
                setRestoringEmployee(null);
              }
            }}>
              {t('common.restore')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deletingEmployee} onOpenChange={(open) => !open && setDeletingEmployee(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('employee.areYouSure')}</AlertDialogTitle>
            <AlertDialogDescription>
              {rich(t('employee.deleteEmployeeDesc'), { undo: <strong>{t('employee.cannotUndo')}</strong>, name: <strong>{deletingEmployee?.fullName}</strong> })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeletingEmployee(null)}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={async (e) => {
              e.preventDefault();
              if (deletingEmployee) {
                await onDeletePermanently(deletingEmployee.id);
                setDeletingEmployee(null);
              }
            }}>
              {t('employee.deletePermanently')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!clothingPrintData} onOpenChange={(open) => !open && setClothingPrintData(null)}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:max-w-3xl max-h-[90dvh] flex flex-col">
          <DialogHeader className="flex-shrink-0 flex flex-row items-center justify-between pr-8">
            <DialogTitle>{t('employee.clothingTitle')}</DialogTitle>
            <Button size="sm" onClick={handleDoPrint}>
              <Printer className="mr-2 h-4 w-4" />
              {t('employee.printPdf')}
            </Button>
          </DialogHeader>
          <div className="flex-grow overflow-y-auto">
            {clothingPrintData && (
              <div className="bg-white border rounded-md">
                <ClothingIssuancePrintForm
                  ref={clothingPrintRef}
                  employee={clothingPrintData.employee}
                  issuance={clothingPrintData.issuance}
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <div className="print-only">
        {clothingPrintData && (
          <ClothingIssuancePrintForm
            ref={clothingPrintRef}
            employee={clothingPrintData.employee}
            issuance={clothingPrintData.issuance}
          />
        )}
      </div>

      {/* Okno formularza pracownika — bottom sheet na mobile, dialog na desktopie */}
      {(() => {
        if (!editingEmployee) return null;
        const form = (
          <EmployeeForm
            employee={editingEmployee}
            onSave={async (data) => {
              const success = await handleSaveEmployee(data);
              if (success) setEditingEmployee(null);
            }}
            onCancel={() => setEditingEmployee(null)}
            onPrintClothing={handlePrintClothingIssuance}
            config={config}
          />
        );

        const timeline = (
          <div className="mt-6">
            <EmployeeTimeline employee={editingEmployee} />
          </div>
        );

        if (isMobile) {
          return (
            <Sheet open={!!editingEmployee} onOpenChange={(open) => !open && setEditingEmployee(null)}>
              <SheetContent
                side="bottom"
                className="h-[92dvh] p-0 flex flex-col rounded-t-2xl bg-background [&>button]:hidden"
                onInteractOutside={(e) => e.preventDefault()}
              >
                <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-border shrink-0" aria-hidden="true" />
                <SheetHeader className="px-4 py-3 border-b border-border bg-card shrink-0 text-left">
                  <SheetTitle className="text-lg font-bold tracking-tight">{t('employee.editEmployee')}</SheetTitle>
                </SheetHeader>
                <div className="flex-1 min-h-0 overflow-y-auto p-3.5 custom-scrollbar">
                  {form}
                  {timeline}
                </div>
              </SheetContent>
            </Sheet>
          );
        }

        return (
          <Dialog open={!!editingEmployee} onOpenChange={(open) => !open && setEditingEmployee(null)}>
            <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-2rem)] max-w-5xl flex-col overflow-hidden rounded-2xl border-border bg-background p-0 shadow-2xl">
              <DialogHeader className="shrink-0 border-b border-border bg-card px-6 py-4">
                <DialogTitle className="text-lg font-bold tracking-tight">
                  {t('employee.editEmployee')}
                </DialogTitle>
              </DialogHeader>
              <div className="min-h-0 flex-grow overflow-y-auto p-5 custom-scrollbar">
                {form}
                {timeline}
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      <LegalizationEmailDialog
        isOpen={!!legalizationEmployee}
        onOpenChange={(open) => !open && setLegalizationEmployee(null)}
        employee={legalizationEmployee}
      />

    </div>
  );
}
