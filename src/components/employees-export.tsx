'use client';

import React, { useState } from 'react';
import { Download, FileDown, Loader2, Share, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCertificateDownload } from '@/components/bulk-cert-download-button';
import { DepartmentExportDialog } from '@/components/department-excel-export-button';
import { exportEmployeesToExcel } from '@/components/excel-export-button';
import { useI18n } from '@/lib/i18n';
import type { Employee } from '@/lib/types';

export interface ExportAction {
  key: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
  disabled?: boolean;
}

/** Wszystkie eksporty listy pracowników w jednym miejscu. `dialog` należy wyrenderować poza menu. */
export function useEmployeeExports({ employees, columns, fileName, departments, certificates }: {
  employees: Employee[];
  columns: { key: keyof Employee; name: string }[];
  fileName: string;
  departments?: string[];
  certificates?: boolean;
}) {
  const { t } = useI18n();
  const [departmentsOpen, setDepartmentsOpen] = useState(false);
  const { download, isDownloading } = useCertificateDownload(employees);
  const empty = employees.length === 0;

  const actions: ExportAction[] = [
    { key: 'list', label: t('importx.exportToExcel'), icon: FileDown, run: () => void exportEmployeesToExcel(employees, columns, fileName), disabled: empty },
  ];
  if (departments) {
    actions.push({ key: 'departments', label: t('importx.exportByDepartment'), icon: FileDown, run: () => setDepartmentsOpen(true), disabled: empty });
  }
  if (certificates) {
    actions.push({ key: 'certificates', label: t('importx.downloadCertificates'), icon: isDownloading ? Loader2 : Download, run: () => void download(), disabled: isDownloading });
  }

  const dialog = departments ? (
    <DepartmentExportDialog open={departmentsOpen} onOpenChange={setDepartmentsOpen} employees={employees} departments={departments} columns={columns} />
  ) : null;

  return { actions, dialog };
}

/** Komputer: jeden przycisk „Eksport” z listą formatów. */
export function ExportButton({ actions }: { actions: ExportAction[] }) {
  const { t } = useI18n();
  if (actions.length === 1) {
    return (
      <Button variant="outline" onClick={actions[0].run} disabled={actions[0].disabled}>
        <Share className="mr-2 h-4 w-4" />
        {t('employee.exportMenu')}
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Share className="mr-2 h-4 w-4" />
          {t('employee.exportMenu')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.map(({ key, label, icon: Icon, run, disabled }) => (
          <DropdownMenuItem key={key} onSelect={run} disabled={disabled}>
            <Icon className="mr-2 h-4 w-4" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
