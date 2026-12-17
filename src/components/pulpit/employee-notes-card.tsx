'use client';

import { useEffect, useMemo, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { MessageSquareText } from 'lucide-react';
import { getFirebaseServices } from '@/lib/firebase';
import { formatDate } from '@/lib/date';
import { useI18n } from '@/lib/i18n';
import type { Employee, EmployeeNote } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function EmployeeNotesCard({ employees }: { employees: Employee[] }) {
  const { t } = useI18n();
  const [notes, setNotes] = useState<EmployeeNote[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const services = getFirebaseServices();
    if (!services) {
      setError(true);
      setLoading(false);
      return;
    }
    return onValue(ref(services.db, 'employeeNotes'), snapshot => {
      const entries: EmployeeNote[] = [];
      snapshot.forEach(child => {
        const value = child.val();
        if (value && typeof value.date === 'string' && typeof value.text === 'string') {
          entries.push({ ...value, id: child.key });
        }
      });
      setNotes(entries);
      setError(false);
      setLoading(false);
    }, () => {
      setError(true);
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => notes
    .filter(note => (!from || note.date >= from) && (!to || note.date <= to))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')),
  [notes, from, to]);
  const names = useMemo(() => new Map(employees.map(employee => [employee.id, employee.fullName])), [employees]);
  const invalidRange = !!from && !!to && from > to;

  return (
    <Card className="glass-card min-w-0">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><MessageSquareText className="h-5 w-5 text-primary" />{t('dashboard.employeeNotes')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label htmlFor="notes-from">{t('dashboard.notesFrom')}</Label><Input id="notes-from" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="notes-to">{t('dashboard.notesTo')}</Label><Input id="notes-to" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
        </div>
        {invalidRange ? <p role="alert" className="text-sm text-destructive">{t('dashboard.notesInvalidRange')}</p> : error ? <p role="alert" className="text-sm text-destructive">{t('dashboard.notesLoadError')}</p> : loading ? <p className="text-sm text-muted-foreground">{t('common.loading')}</p> : filtered.length === 0 ? <p className="text-sm text-muted-foreground">{t('dashboard.notesEmpty')}</p> : (
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {filtered.map(note => <div key={note.id} className="rounded-xl border p-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2"><span className="font-semibold">{names.get(note.employeeId) || note.employeeFullName}</span><span className="text-muted-foreground">{formatDate(note.date)}</span></div>
              <p className="mt-1 whitespace-pre-wrap break-words">{note.text}</p>
            </div>)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
