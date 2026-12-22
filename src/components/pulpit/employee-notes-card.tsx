'use client';

import { useEffect, useMemo, useState } from 'react';
import { onValue, ref, update } from 'firebase/database';
import { CalendarSearch, Check } from 'lucide-react';
import { getFirebaseServices } from '@/lib/firebase';
import { formatDate } from '@/lib/date';
import { getDateLocale, useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';
import type { Employee, EmployeeNote } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { ListGroup, ListSection } from '@/components/ui/grouped-list';
import { cn } from '@/lib/utils';

/** Tyle otwartych uwag widać od razu; reszta po „Pokaż wszystkie”. */
const PREVIEW_COUNT = 3;

export function EmployeeNotesCard({ employees, canEdit = false }: { employees: Employee[]; canEdit?: boolean }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [notes, setNotes] = useState<EmployeeNote[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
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

  // Tylko dni, w których naprawdę są uwagi (także wykonane): najnowsze pierwsze, pogrupowane w miesiące.
  const months = useMemo(() => {
    const counts = new Map<string, number>();
    notes.forEach(note => counts.set(note.date, (counts.get(note.date) ?? 0) + 1));
    const byMonth = new Map<string, { date: string; count: number }[]>();
    [...counts].sort(([a], [b]) => b.localeCompare(a)).forEach(([date, count]) => {
      const month = date.slice(0, 7);
      byMonth.set(month, [...(byMonth.get(month) ?? []), { date, count }]);
    });
    return [...byMonth].map(([month, days]) => ({ month, days }));
  }, [notes]);
  // Dzień, z którego usunięto ostatnią uwagę, przestaje filtrować
  const active = useMemo(() => new Set(picked.filter(date => notes.some(note => note.date === date))), [picked, notes]);
  const searching = active.size > 0;

  // Wykonane uwagi są ukryte; pojawiają się dopiero po wybraniu dni.
  const filtered = useMemo(() => notes
    .filter(note => (active.size > 0 ? active.has(note.date) : !note.completed))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')),
  [notes, active]);
  const names = useMemo(() => new Map(employees.map(employee => [employee.id, employee.fullName])), [employees]);
  const visible = searching || expanded ? filtered : filtered.slice(0, PREVIEW_COUNT);

  function toggleFilter() {
    if (filterOpen) setPicked([]);
    setFilterOpen(!filterOpen);
  }

  /** Zaznacza podane dni, a gdy wszystkie są już zaznaczone — odznacza je. */
  function toggleDates(dates: string[]) {
    setPicked(dates.every(date => active.has(date))
      ? [...active].filter(date => !dates.includes(date))
      : [...new Set([...active, ...dates])]);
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
          {months.length > 0 && (
            <div className="max-h-64 space-y-3 overflow-y-auto">
              {months.map(({ month, days }) => (
                <div key={month} className="space-y-1.5">
                  <button type="button" onClick={() => toggleDates(days.map(day => day.date))} aria-pressed={days.every(day => active.has(day.date))}
                    className="flex min-h-9 items-center text-[13px] font-semibold text-foreground underline-offset-4 first-letter:uppercase hover:underline">
                    {formatDate(`${month}-01`, 'LLLL yyyy', getDateLocale())}
                  </button>
                  <div className="flex flex-wrap gap-2">
                    {days.map(({ date, count }) => (
                      <button key={date} type="button" onClick={() => toggleDates([date])} aria-pressed={active.has(date)} aria-label={`${formatDate(date)} (${count})`}
                        className={cn('flex h-10 min-w-11 items-center justify-center gap-1.5 rounded-full border px-3 text-sm font-medium tabular-nums transition-colors',
                          active.has(date) ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary/50')}>
                        {formatDate(date, 'dd.MM')}
                        {count > 1 && <span className={cn('text-xs', active.has(date) ? 'opacity-90' : 'text-muted-foreground')}>×{count}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">{t(months.length > 0 ? 'dashboard.notesHint' : 'dashboard.notesNoDates')}</p>
        </div>
      )}

      {error ? message(t('dashboard.notesLoadError'), true)
        : loading ? message(t('common.loading'))
        : filtered.length === 0 ? message(t('dashboard.notesNoneOpen'))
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
