'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { Badge } from '@/components/ui/badge';
import { isInWeek } from '@/lib/dashboard-actions';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import { PlusCircle, Printer } from 'lucide-react';
import type { Employee, ClothingIssuance } from '@/lib/types';
import { ClothingIssuancePrintForm } from '@/components/clothing-issuance-print-form';
import { PageHeader } from '@/components/page-header';
import { ExcelImportButton } from '@/components/excel-import-button';
import { HireDateImportButton } from '@/components/hire-date-import-button';
import { ContractEndDateImportButton } from '@/components/contract-end-date-import-button';
import { ExportButton, useEmployeeExports } from '@/components/employees-export';
import { ListMenu, ListMenuDivider, ListMenuExports, ListMenuLabel } from '@/components/list-menu';
import { useAppContext } from '@/context/app-context';
import { useEmployees } from '@/hooks/use-employees';
import { useI18n, rich } from '@/lib/i18n';
import { useIsMobile } from '@/hooks/use-mobile';
import { useRouter } from 'next/navigation';
import { EmployeesSwitch } from '@/components/employees-switch';
import { EmployeeTable } from '../employees/employee-table';
import { EmployeeForm } from '@/components/employee-form';
import { TerminateEmployeeDialog } from '@/components/terminate-employee-dialog';
import { LegalizationEmailDialog } from '@/components/legalization-email-dialog';
import { AbsenceEmailDialog } from '@/components/absence-email-dialog';
import { EmployeeTimeline } from '@/components/employee-timeline';

const exportColumns = [
  { key: 'fullName' as keyof Employee, name: 'Nazwisko i imię' },
  { key: 'hireDate' as keyof Employee, name: 'Data zatrudnienia' },
  { key: 'contractEndDate' as keyof Employee, name: 'Umowa do' },
  { key: 'jobTitle' as keyof Employee, name: 'Stanowisko' },
  { key: 'department' as keyof Employee, name: 'Dział' },
  { key: 'manager' as keyof Employee, name: 'Kierownik' },
  { key: 'cardNumber' as keyof Employee, name: 'Nr karty' },
  { key: 'nationality' as keyof Employee, name: 'Narodowość' },
  { key: 'legalizationStatus' as keyof Employee, name: 'Status legalizacyjny' },
  { key: 'lockerNumber' as keyof Employee, name: 'Nr szafki' },
  { key: 'lockerNumber2' as keyof Employee, name: 'Nr szafki 2' },
  { key: 'lockerNumber3' as keyof Employee, name: 'Nr szafki 3' },
  { key: 'departmentLockerNumber' as keyof Employee, name: 'Nr szafki w dziale' },
  { key: 'sealNumber' as keyof Employee, name: 'Nr pieczęci' },
  { key: 'welderLicense' as keyof Employee, name: 'Licencja spawacza' },
];

export default function AktywniPage() {
  const { config, isLoading: isContextLoading, handleTerminateEmployee, handleDeleteEmployeePermanently, handleSaveEmployee } = useAppContext();
  // Pracownik na urlopie NIE znika z listy — wiersz ma plakietkę „Urlop”
  const { employees: activeEmployees, isLoading: isEmployeesLoading } = useEmployees('aktywny');
  const router = useRouter();
  const { t } = useI18n();
  const isMobile = useIsMobile();

  const [terminatingEmployee, setTerminatingEmployee] = useState<Employee | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(null);
  const [clothingPrintData, setClothingPrintData] = useState<{ employee: Employee; issuance: ClothingIssuance } | null>(null);
  
  const [editingEmployee, setEditingEmployee] = useState<Employee | 'new' | null>(null);
  const [hireWeekOnly, setHireWeekOnly] = useState(false);

  // Deep link z Pulpitu: /aktywni?zatrudnienie=tydzien
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setHireWeekOnly(params.get('zatrudnienie') === 'tydzien');
  }, []);

  const visibleEmployees = useMemo(
    () => (hireWeekOnly ? activeEmployees.filter((employee) => isInWeek(employee.hireDate)) : activeEmployees),
    [activeEmployees, hireWeekOnly]
  );

  const exports = useEmployeeExports({
    employees: visibleEmployees,
    columns: exportColumns,
    fileName: 'aktywni_pracownicy',
    departments: config.departments?.map(d => d.name) ?? [],
    certificates: true,
  });

  const importItems = (
    <>
      <ListMenuLabel>{t('employee.importUpdate')}</ListMenuLabel>
      <ExcelImportButton variant="ghost" className="w-full justify-start min-h-12 md:min-h-9" />
      <HireDateImportButton variant="ghost" className="w-full justify-start min-h-12 md:min-h-9" />
      <ContractEndDateImportButton variant="ghost" className="w-full justify-start min-h-12 md:min-h-9" />
    </>
  );

  const clearHireWeekFilter = () => {
    setHireWeekOnly(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('zatrudnienie');
    window.history.replaceState(null, '', url);
  };
  const [legalizationEmployee, setLegalizationEmployee] = useState<Employee | null>(null);
  const [absenceEmployee, setAbsenceEmployee] = useState<Employee | null>(null);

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

  // Zwolnienie: najpierw okno z datą i powodem, dopiero potem zmiana statusu.
  const confirmTerminate = async (employee: Employee, details: { terminationDate: string; terminationReason?: string }) => {
    const success = await handleTerminateEmployee(employee.id, employee.fullName, details);
    if (success && editingEmployee && editingEmployee !== 'new' && editingEmployee.id === employee.id) {
      setEditingEmployee(null);
    }
    return success;
  };

  const onDeletePermanently = async (id: string) => {
    await handleDeleteEmployeePermanently(id);
  };

  const handleEditEmployee = (employee: Employee) => {
    setEditingEmployee(employee);
  };

  const handleAddNew = () => {
    setEditingEmployee('new');
  };

  const handleDuplicateEmployee = (employee: Employee) => {
    const template: Employee = {
      ...employee,
      id: '',
      fullName: '',
      cardNumber: '',
      lockerNumber: '',
      lockerNumber2: '',
      lockerNumber3: '',
      departmentLockerNumber: '',
      sealNumber: '',
      hireDate: '',
      terminationDate: '',
      plannedTerminationDate: '',
      vacationStartDate: '',
      vacationEndDate: '',
      contractEndDate: '',
      legalizationStatus: 'Brak',
      status: 'aktywny',
    };
    setEditingEmployee(template);
  };

  return (
    <div className="flex h-full w-full flex-col px-4 pt-4 md:px-6 md:pt-5">
          <PageHeader
            title={t('nav.aktywniShort')}
          >
            <EmployeesSwitch className="w-full md:mr-2 md:w-auto" />
            <div className="hidden shrink-0 items-center gap-2 md:flex">
              <ExportButton actions={exports.actions} />
              <ListMenu>{() => importItems}</ListMenu>
              <Button onClick={handleAddNew}>
                <PlusCircle className="mr-2 h-4 w-4" />
                {t('employee.addEmployee')}
              </Button>
            </div>
          </PageHeader>

          {/* FAB — dodawanie pracownika (mobile, strefa kciuka) */}
          <Button
            onClick={handleAddNew}
            size="icon"
            className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 h-14 w-14 rounded-full shadow-lg shadow-primary/30 md:hidden"
            title={t('employee.addEmployee')}
          >
            <PlusCircle className="h-6 w-6" />
            <span className="sr-only">{t('employee.addEmployee')}</span>
          </Button>

          <div className="flex flex-col flex-grow min-h-0">
             {hireWeekOnly && (
               <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
                 <Badge variant="secondary" className="min-h-8 gap-1.5 px-2.5 text-xs">
                   {t('employee.hiredThisWeek', { count: visibleEmployees.length })}
                 </Badge>
                 <Button variant="ghost" size="sm" onClick={clearHireWeekFilter}>
                   {t('employee.clearFilter')}
                 </Button>
               </div>
             )}
             <EmployeeTable
                data={visibleEmployees}
                isLoading={isContextLoading || isEmployeesLoading}
                status="aktywny"
                config={config}
                onEdit={handleEditEmployee}
                onTerminate={setTerminatingEmployee}
                onDelete={setDeletingEmployee}
                onLegalizationEmail={setLegalizationEmployee}
                onAbsenceEmail={setAbsenceEmployee}
                onDuplicate={handleDuplicateEmployee}
                exportColumns={exportColumns}
                exportFileName="aktywni_pracownicy"
                toolbarActions={
                  <ListMenu>
                    {(close) => (
                      <>
                        <ListMenuExports actions={exports.actions} close={close} />
                        <ListMenuDivider />
                        {importItems}
                      </>
                    )}
                  </ListMenu>
                }
                initialSorting={[{ id: 'hireDate', desc: true }]}
             />
          </div>

          {exports.dialog}

          <TerminateEmployeeDialog
            employee={terminatingEmployee}
            reasons={config.terminationReasons ?? []}
            onCancel={() => setTerminatingEmployee(null)}
            onConfirm={confirmTerminate}
          />

          <AlertDialog open={!!deletingEmployee} onOpenChange={(open) => !open && setDeletingEmployee(null)}>
              <AlertDialogContent>
                  <AlertDialogHeader>
                      <AlertDialogTitle>{t('employee.deleteEmployeeTitle')}</AlertDialogTitle>
                      <AlertDialogDescription>
                          {rich(t('employee.deleteEmployeeDesc'), { undo: <strong>{t('employee.cannotUndo')}</strong>, name: <strong>{deletingEmployee?.fullName}</strong> })}
                      </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                      <AlertDialogCancel onClick={() => setDeletingEmployee(null)}>{t('common.cancel')}</AlertDialogCancel>
                      <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={async (e) => {
                          e.preventDefault();
                          if(deletingEmployee) {
                              await onDeletePermanently(deletingEmployee.id)
                              setDeletingEmployee(null)
                          }
                      }}>
                          {t('employee.deletePermanently')}
                      </AlertDialogAction>
                  </AlertDialogFooter>
              </AlertDialogContent>
          </AlertDialog>

        {/* Dialog wydania odzieży - renderowany na poziomie strony, poza dialogiem pracownika */}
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
          const form = editingEmployee && (
            <EmployeeForm
              employee={editingEmployee === 'new' ? null : editingEmployee}
              onSave={async (data) => {
                const success = await handleSaveEmployee(data);
                if (success) setEditingEmployee(null);
              }}
              onCancel={() => setEditingEmployee(null)}
              onTerminate={() => {
                if (editingEmployee && editingEmployee !== 'new') setTerminatingEmployee(editingEmployee);
              }}
              onPrintClothing={handlePrintClothingIssuance}
              config={config}
            />
          );

          const title = !editingEmployee || editingEmployee === 'new' || !editingEmployee.id
            ? t('employee.addEmployee')
            : t('employee.editEmployee');

          const timeline = editingEmployee && editingEmployee !== 'new' && editingEmployee.id ? (
            <div className="mt-6">
              <EmployeeTimeline employee={editingEmployee} />
            </div>
          ) : null;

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
                    <SheetTitle className="text-lg font-bold tracking-tight">{title}</SheetTitle>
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
                  <DialogTitle className="text-lg font-bold tracking-tight">{title}</DialogTitle>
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

        <AbsenceEmailDialog
          isOpen={!!absenceEmployee}
          onOpenChange={(open) => !open && setAbsenceEmployee(null)}
          employee={absenceEmployee}
        />

    </div>
  );
}
