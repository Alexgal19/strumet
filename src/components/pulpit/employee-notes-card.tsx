'use client';

import { useEffect, useMemo, useState } from 'react';
import { onValue, ref, update } from 'firebase/database';
import { CalendarSearch, Check } from 'lucide-react';
import { getFirebaseServices } from '@/lib/firebase';
import { formatDate } from '@/lib/date';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';
import type { Employee, EmployeeNote } from '@/lib/types';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ListGroup, ListSection } from '@/components/ui/grouped-list';
import { cn } from '@/lib/utils';

/** Tyle otwartych uwag widać od razu; reszta po „Pokaż wszystkie”. */
const PREVIEW_COUNT = 3;

export function EmployeeNotesCard({ employees, canEdit = false }: { employees: Employee[]; canEdit?: boolean }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [notes, setNotes] = useState<EmployeeNote[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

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
  const searching = !!from || !!to;
  const visible = searching || expanded ? filtered : filtered.slice(0, PREVIEW_COUNT);

  function toggleFilter() {
    if (filterOpen) {
      setFrom('');
      setTo('');
    }
    setFilterOpen(!filterOpen);
  }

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

  const message = (text: string, alert = false) => (
    <ListGroup><p role={alert ? 'alert' : undefined} className={cn('px-4 py-4 text-sm', alert ? 'text-destructive' : 'text-muted-foreground')}>{text}</p></ListGroup>
  );

  return (
    <ListSection
      id="dashboard-notes-title"
      title={t('dashboard.employeeNotes')}
      action={
        <Button type="button" variant="ghost" size="icon" aria-label={t('dashboard.notesFilter')} title={t('dashboard.notesFilter')}
          aria-expanded={filterOpen} onClick={toggleFilter} className={cn('h-10 w-10 shrink-0 rounded-full text-primary', filterOpen && 'bg-primary/10')}>
          <CalendarSearch className="h-5 w-5" />
        </Button>
      }
    >
      {filterOpen && (
        <div className="space-y-2 rounded-2xl bg-secondary p-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0 space-y-1"><Label htmlFor="notes-from">{t('dashboard.notesFrom')}</Label><Input id="notes-from" className="min-w-0 w-full" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
            <div className="min-w-0 space-y-1"><Label htmlFor="notes-to">{t('dashboard.notesTo')}</Label><Input id="notes-to" className="min-w-0 w-full" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
          </div>
          <p className="text-xs text-muted-foreground">{t('dashboard.notesHint')}</p>
        </div>
      )}

      {invalidRange ? message(t('dashboard.notesInvalidRange'), true)
        : error ? message(t('dashboard.notesLoadError'), true)
        : loading ? message(t('common.loading'))
        : filtered.length === 0 ? message(t(searching ? 'dashboard.notesEmpty' : 'dashboard.notesNoneOpen'))
        : (
          <ListGroup>
            {visible.map(note => (
              <div key={note.id} className="flex min-h-[60px] items-start gap-1.5 py-2 pl-2 pr-4">
                {canEdit ? (
                  <button type="button" onClick={() => setCompleted(note.id, !note.completed)}
                    aria-label={note.completed ? t('dashboard.noteRestore') : t('dashboard.noteDone')}
                    title={note.completed ? t('dashboard.noteRestore') : t('dashboard.noteDone')}
                    className="group flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
                    <span className={cn('flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors',
                      note.completed ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-muted-foreground/40 text-transparent group-hover:border-emerald-600 group-hover:text-emerald-600')}>
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                  </button>
                ) : <span className="w-2.5 shrink-0" />}
                <div className="min-w-0 flex-1 py-0.5">
                  <p className="whitespace-pre-wrap break-words text-[15px] leading-snug [overflow-wrap:anywhere]">{note.text}</p>
                  <p className="mt-0.5 break-words text-[13px] text-muted-foreground [overflow-wrap:anywhere]">
                    <span>{names.get(note.employeeId) || note.employeeFullName}</span> · {formatDate(note.date)}
                    {note.completed && <span className="font-semibold text-emerald-700 dark:text-emerald-400"> · {t('dashboard.noteDone')}</span>}
                  </p>
                </div>
              </div>
            ))}
            {!searching && filtered.length > PREVIEW_COUNT && (
              <button type="button" onClick={() => setExpanded(!expanded)} className="flex min-h-11 w-full items-center justify-center text-sm font-semibold text-primary">
                {expanded ? t('dashboard.showLess') : t('dashboard.showAll', { count: filtered.length })}
              </button>
            )}
          </ListGroup>
        )}
    </ListSection>
  );
}
