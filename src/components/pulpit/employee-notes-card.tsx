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
import { Badge } from '@/components/ui/badge';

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
    <Card className="glass-card min-w-0 border-primary/25">
      <CardHeader className="gap-4 space-y-0 pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            <MessageSquareText className="h-5 w-5 text-primary" />
            {t('dashboard.employeeNotes')}
            {!loading && !error && !invalidRange && <Badge variant="secondary">{filtered.length}</Badge>}
          </CardTitle>
          <p className="text-xs text-muted-foreground">{t('dashboard.notesHint')}</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-3 lg:w-auto">
          <div className="min-w-0 space-y-1"><Label htmlFor="notes-from">{t('dashboard.notesFrom')}</Label><Input id="notes-from" className="min-w-0 w-full lg:w-44" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
          <div className="min-w-0 space-y-1"><Label htmlFor="notes-to">{t('dashboard.notesTo')}</Label><Input id="notes-to" className="min-w-0 w-full lg:w-44" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
        </div>
      </CardHeader>
      <CardContent>
        {invalidRange ? <p role="alert" className="text-sm text-destructive">{t('dashboard.notesInvalidRange')}</p> : error ? <p role="alert" className="text-sm text-destructive">{t('dashboard.notesLoadError')}</p> : loading ? <p className="text-sm text-muted-foreground">{t('common.loading')}</p> : filtered.length === 0 ? <p className="text-sm text-muted-foreground">{t('dashboard.notesEmpty')}</p> : (
          <div role="region" tabIndex={0} aria-label={t('dashboard.employeeNotes')} className="grid max-h-72 grid-cols-1 gap-3 overflow-y-auto rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(note => <div key={note.id} className="min-w-0 rounded-xl border bg-muted/20 p-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2"><span className="min-w-0 break-words font-semibold [overflow-wrap:anywhere]">{names.get(note.employeeId) || note.employeeFullName}</span><span className="shrink-0 text-muted-foreground">{formatDate(note.date)}</span></div>
              <p className="mt-1 whitespace-pre-wrap break-words">{note.text}</p>
            </div>)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
