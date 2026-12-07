'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, FileSpreadsheet, FileUp, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAppContext } from '@/context/app-context';
import { useToast } from '@/hooks/use-toast';
import { formatDate } from '@/lib/date';
import { isFormerEmployee } from '@/lib/employee-status';
import {
  compareWithEnova,
  parseEnovaSheets,
  type CompareRow,
  type EnovaGroup,
  type EnovaPerson,
  type MatchKind,
  type StrumetPerson,
} from '@/lib/enova-compare';
import { normalizeForSearch } from '@/lib/search';
import { t, type TranslationKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';

type Filter = 'problems' | MatchKind | 'expired' | 'contract' | 'all';

const KIND_LABEL: Record<MatchKind, TranslationKey> = {
  onlyEnova: 'enova.kindOnlyEnova',
  onlyStrumet: 'enova.kindOnlyStrumet',
  similar: 'enova.kindSimilar',
  reversed: 'enova.kindReversed',
  exact: 'enova.kindExact',
};

const KIND_CLASS: Record<MatchKind, string> = {
  onlyEnova: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
  onlyStrumet: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
  similar: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  reversed: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  exact: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
};

const GROUP_LABEL: Record<EnovaGroup, TranslationKey> = {
  pracuja: 'enova.groupPracuja',
  przerwa: 'enova.groupPrzerwa',
  umowa: 'enova.groupUmowa',
  inne: 'enova.groupInne',
};

const isExpired = (r: CompareRow) => !!r.strumet && r.enova?.group === 'umowa';
const isProblem = (r: CompareRow) =>
  r.kind === 'onlyEnova' || r.kind === 'onlyStrumet' || r.kind === 'similar' || isExpired(r);

const matchesFilter = (r: CompareRow, f: Filter) => {
  if (f === 'all') return true;
  if (f === 'problems') return isProblem(r);
  if (f === 'expired') return isExpired(r);
  if (f === 'contract') return !!r.contractDiffers;
  return r.kind === f;
};

const pct = (score?: number) => Math.round((score ?? 0) * 100);
const fmt = (iso?: string) => (iso ? formatDate(iso, 'dd.MM.yyyy') : '—');

function notesOf(r: CompareRow): string[] {
  const notes: string[] = [];
  if (r.kind === 'similar') notes.push(t('enova.similarity', { percent: pct(r.score) }));
  if (r.kind === 'onlyStrumet') notes.push(t('enova.notInEnova'));
  if (r.suggestion) notes.push(t('enova.maybe', { name: r.suggestion.person.fullName, percent: pct(r.suggestion.score) }));
  if (r.terminated) notes.push(t('enova.inTerminated', { name: r.terminated.fullName }));
  if (isExpired(r)) notes.push(t('enova.expiredButActive'));
  if (r.contractDiffers) {
    notes.push(t('enova.contractDiffers', { enova: fmt(r.enova?.contractTo), strumet: fmt(r.strumet?.contractEndDate) }));
  }
  return notes;
}

async function readEnovaFile(file: File): Promise<EnovaPerson[]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array', cellDates: true });
  return parseEnovaSheets(
    wb.SheetNames.map(name => ({
      name,
      rows: XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: true, defval: null }),
    }))
  );
}

/**
 * Porównanie aktywnych pracowników z plikiem z aplikacji Raport ENOVA (osoby zarejestrowane w biurze głównym).
 * Tylko do odczytu – wyłapuje rozbieżności (brak osoby, literówki, odwrócona kolejność, wygasła umowa).
 */
export default function PorownanieEnovaPage() {
  const { employees, isLoading } = useAppContext();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [enova, setEnova] = useState<EnovaPerson[] | null>(null);
  const [reading, setReading] = useState(false);
  const [filter, setFilter] = useState<Filter>('problems');
  const [query, setQuery] = useState('');

  const { active, terminated } = useMemo(() => {
    const toPerson = (e: (typeof employees)[number]): StrumetPerson => ({
      id: e.id,
      fullName: e.fullName ?? '',
      department: e.department,
      nationality: e.nationality,
      contractEndDate: e.contractEndDate,
    });
    const withName = employees.filter(e => e.fullName?.trim());
    return {
      active: withName.filter(e => !isFormerEmployee(e)).map(toPerson),
      terminated: withName.filter(e => isFormerEmployee(e)).map(toPerson),
    };
  }, [employees]);

  const rows = useMemo(() => (enova ? compareWithEnova(enova, active, terminated) : []), [enova, active, terminated]);

  const filters: { id: Filter; label: string; count: number }[] = useMemo(() => {
    const count = (f: Filter) => rows.filter(r => matchesFilter(r, f)).length;
    const list: [Filter, TranslationKey][] = [
      ['problems', 'enova.kindProblems'],
      ['onlyEnova', 'enova.kindOnlyEnova'],
      ['onlyStrumet', 'enova.kindOnlyStrumet'],
      ['similar', 'enova.kindSimilar'],
      ['expired', 'enova.kindExpired'],
      ['reversed', 'enova.kindReversed'],
      ['contract', 'enova.kindContract'],
      ['exact', 'enova.kindExact'],
      ['all', 'enova.kindAll'],
    ];
    return list.map(([id, key]) => ({ id, label: t(key), count: count(id) }));
  }, [rows]);

  const q = normalizeForSearch(query.trim());
  const visible = rows.filter(
    r =>
      matchesFilter(r, filter) &&
      (!q ||
        normalizeForSearch(`${r.enova?.name ?? ''} ${r.strumet?.fullName ?? ''} ${r.suggestion?.person.fullName ?? ''}`).includes(q))
  );

  const onFile = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    setReading(true);
    try {
      const people = await readEnovaFile(file);
      if (people.length === 0) {
        toast({ variant: 'destructive', title: t('enova.readError'), description: t('enova.noPeople') });
        return;
      }
      setEnova(people);
      setFileName(file.name);
      setFilter('problems');
    } catch (err) {
      console.error('ENOVA file read failed:', err);
      toast({ variant: 'destructive', title: t('enova.readError'), description: t('enova.readErrorDesc') });
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const exportExcel = async () => {
    const XLSX = await import('xlsx');
    const data = visible.map(r => ({
      [t('enova.colStatus')]: t(KIND_LABEL[r.kind]),
      [`${t('enova.colEnova')}`]: r.enova?.name ?? '',
      [`${t('enova.colEnova')} – grupa`]: r.enova ? t(GROUP_LABEL[r.enova.group]) : '',
      [`${t('enova.colEnova')} – zakład`]: r.enova?.client ?? '',
      [`${t('enova.colEnova')} – umowa do`]: r.enova?.contractTo ? fmt(r.enova.contractTo) : '',
      [t('enova.colStrumet')]: r.strumet?.fullName ?? '',
      [`${t('enova.colStrumet')} – dział`]: r.strumet?.department ?? '',
      [t('enova.colNotes')]: notesOf(r).join('; '),
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [18, 32, 16, 24, 14, 32, 20, 60].map(wch => ({ wch }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Porównanie');
    XLSX.writeFile(wb, `Porownanie_ENOVA_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-6 text-foreground">
      <PageHeader title={t('enova.title')} description={t('enova.description')} icon={<FileSpreadsheet className="h-5 w-5" />}>
        <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={onFile} />
        <Button type="button" onClick={() => fileRef.current?.click()} disabled={reading}>
          {reading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
          {enova ? t('enova.loadAnother') : t('enova.loadFile')}
        </Button>
        {enova && (
          <Button type="button" variant="outline" onClick={exportExcel} disabled={visible.length === 0}>
            <Download className="mr-2 h-4 w-4" />
            {t('enova.exportResult')}
          </Button>
        )}
      </PageHeader>

      {!enova && (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">{t('enova.hint')}</CardContent>
        </Card>
      )}

      {enova && (
        <>
          <p className="text-sm text-muted-foreground">
            {t('enova.fileInfo', { file: fileName, enova: enova.length, strumet: active.length })}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {filters.map(f => (
              <Button
                key={f.id}
                type="button"
                size="sm"
                variant={filter === f.id ? 'default' : 'outline'}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
                <Badge variant="secondary" className="ml-2 tabular-nums">{f.count}</Badge>
              </Button>
            ))}
          </div>

          <Input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t('enova.search')}
            className="h-9 w-full sm:w-72 text-sm"
          />

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full md:min-w-[860px] border-collapse text-sm">
                  <thead className="bg-muted/60 text-left font-semibold">
                    <tr className="border-b">
                      <th className="px-3 py-2">{t('enova.colStatus')}</th>
                      <th className="px-3 py-2">{t('enova.colEnova')}</th>
                      <th className="px-3 py-2">{t('enova.colStrumet')}</th>
                      <th className="px-3 py-2">{t('enova.colNotes')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">{t('enova.empty')}</td>
                      </tr>
                    )}
                    {visible.map((r, i) => (
                      <tr key={`${r.enova?.sheet}-${r.enova?.row}-${r.strumet?.id ?? i}`} className="border-b align-top hover:bg-muted/30">
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className={cn('inline-block rounded px-2 py-0.5 text-xs font-medium', KIND_CLASS[r.kind])}>
                            {t(KIND_LABEL[r.kind])}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          {r.enova ? (
                            <>
                              <div className="font-medium">{r.enova.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {t(GROUP_LABEL[r.enova.group])}
                                {r.enova.client ? ` · ${r.enova.client}` : ''}
                                {r.enova.group === 'przerwa' && (r.enova.breakFrom || r.enova.breakTo)
                                  ? ` · ${t('enova.breakInfo', { from: fmt(r.enova.breakFrom), to: fmt(r.enova.breakTo) })}`
                                  : ''}
                                {' · '}
                                {t('enova.sheetRow', { sheet: r.enova.sheet, row: r.enova.row })}
                              </div>
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {r.strumet ? (
                            <>
                              <Link href={`/pracownicy/${r.strumet.id}`} className="font-medium hover:underline">
                                {r.strumet.fullName}
                              </Link>
                              {r.strumet.department && (
                                <div className="text-xs text-muted-foreground">{r.strumet.department}</div>
                              )}
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-xs">
                          {notesOf(r).map((n, j) => (
                            <div key={j}>{n}</div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
