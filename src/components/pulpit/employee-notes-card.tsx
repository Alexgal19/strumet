'use client';

import { useEffect, useMemo, useState } from 'react';
import { onValue, ref, update } from 'firebase/database';
import { Check, MessageSquareText, Undo2 } from 'lucide-react';
import { getFirebaseServices } from '@/lib/firebase';
import { formatDate } from '@/lib/date';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';
import type { Employee, EmployeeNote } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function EmployeeNotesCard({ employees, canEdit = false }: { employees: Employee[]; canEdit?: boolean }) {
  const { t } = useI18n();
  const { toast } = useToast();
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

  // Wykonane uwagi są ukryte; pojawiają się dopiero po wybraniu dat.
  const filtered = useMemo(() => notes
    .filter(note => (from || to || !note.completed) && (!from || note.date >= from) && (!to || note.date <= to))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')),
  [notes, from, to]);
  const names = useMemo(() => new Map(employees.map(employee => [employee.id, employee.fullName])), [employees]);
  const invalidRange = !!from && !!to && from > to;

  async function setCompleted(id: string, completed: boolean) {
    try {
      const services = getFirebaseServices();
      if (!services) throw new Error('Firebase unavailable');
      await update(ref(services.db, `employeeNotes/${id}`), {
        completed,
        completedAt: completed ? new Date().toISOString() : null,
      });
    } catch {
      toast({ variant: 'destructive', title: t('common.error'), description: t('dashboard.noteUpdateError') });
    }
  }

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
        {invalidRange ? <p role="alert" className="text-sm text-destructive">{t('dashboard.notesInvalidRange')}</p> : error ? <p role="alert" className="text-sm text-destructive">{t('dashboard.notesLoadError')}</p> : loading ? <p className="text-sm text-muted-foreground">{t('common.loading')}</p> : filtered.length === 0 ? <p className="text-sm text-muted-foreground">{t(from || to ? 'dashboard.notesEmpty' : 'dashboard.notesNoneOpen')}</p> : (
          <div role="region" tabIndex={0} aria-label={t('dashboard.employeeNotes')} className="grid max-h-72 grid-cols-1 gap-3 overflow-y-auto rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(note => <div key={note.id} className="min-w-0 rounded-xl border bg-muted/20 p-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2"><span className="min-w-0 break-words font-semibold [overflow-wrap:anywhere]">{names.get(note.employeeId) || note.employeeFullName}</span><span className="shrink-0 text-muted-foreground">{formatDate(note.date)}</span></div>
              <p className="mt-1 whitespace-pre-wrap break-words">{note.text}</p>
              {(note.completed || canEdit) && <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                {note.completed && <Badge variant="outline" className="mr-auto gap-1"><Check className="h-3 w-3" />{t('dashboard.noteDone')}</Badge>}
                {canEdit && <Button type="button" variant={note.completed ? 'ghost' : 'outline'} size="sm" className="h-8 gap-1.5" onClick={() => setCompleted(note.id, !note.completed)}>
                  {note.completed ? <><Undo2 className="h-3.5 w-3.5" />{t('dashboard.noteRestore')}</> : <><Check className="h-3.5 w-3.5" />{t('dashboard.noteDone')}</>}
                </Button>}
              </div>}
            </div>)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
