'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { FileDown } from 'lucide-react';
import type { Employee } from '@/lib/types';
import { formatDate, parseMaybeDate } from '@/lib/date';
import { format } from 'date-fns';


import { t } from '@/lib/i18n';
interface ExcelExportButtonProps {
  employees: Employee[];
  fileName?: string;
  columns: { key: keyof Employee, name: string }[];
  className?: string;
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
}

export async function exportEmployeesToExcel(employees: Employee[], columns: ExcelExportButtonProps['columns'], fileName = 'pracownicy') {
    const dataToExport = employees.map(emp => {
      const row: any = {};
      columns.forEach(col => {
        let value: any = emp[col.key];
        // For date fields, parse back to Date objects for proper Excel export
        if ((col.key === 'hireDate' || col.key === 'terminationDate' || col.key === 'contractEndDate') && value) {
          const parsedDate = parseMaybeDate(value);
          value = parsedDate || value; // Keep original if parsing fails
        }
        row[col.name] = value || '';
      });
      return row;
    });

    const schema = columns.map(col => ({
      column: col.name,
      type: (col.key === 'hireDate' || col.key === 'terminationDate' || col.key === 'contractEndDate') ? Date : String,
      format: (col.key === 'hireDate' || col.key === 'terminationDate' || col.key === 'contractEndDate') ? 'yyyy-mm-dd' : undefined,
      width: Math.max(20, ...dataToExport.map(row => (row[col.name] || '').toString().length)),
      value: (row: any) => row[col.name]
    }));

    const timestamp = format(new Date(), 'yyyy-MM-dd_HH-mm');
    const writeXlsxFile = (await import('write-excel-file')).default;
    await writeXlsxFile(dataToExport, {
      fileName: `${fileName}_${timestamp}.xlsx`,
      schema
    });
}

export function ExcelExportButton({ employees, fileName, columns, className, variant = "outline" }: ExcelExportButtonProps) {
  return (
    <Button variant={variant} className={className} onClick={() => exportEmployeesToExcel(employees, columns, fileName)} disabled={employees.length === 0}>
      <FileDown className="mr-2 h-4 w-4" />
      {t('importx.exportToExcel')}
    </Button>
  );
}
