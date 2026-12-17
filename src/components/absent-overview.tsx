'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Employee, Absence, AbsenceType } from '@/lib/types';
import { ABSENCE_TYPE_META, getAbsenceType } from '@/lib/absence-types';
import { format, subDays, startOfMonth, endOfMonth, isWithinInterval, parseISO } from 'date-fns';
import { useI18n } from '@/lib/i18n';
import { Building, CalendarDays, ChevronRight, UserX, Users, BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AbsentOverviewProps {
  employees: Employee[];
  historicalEmployees?: Employee[];
  absences: Absence[];
  isLoading?: boolean;
}

interface AbsentPerson {
  employee: Employee;
  type: AbsenceType;
}

interface GroupedDepartment {
  department: string;
  people: AbsentPerson[];
}

export function AbsentOverview({ employees, historicalEmployees = employees, absences, isLoading }: AbsentOverviewProps) {
  const { t, tp, dateLocale } = useI18n();
  const today = useMemo(() => new Date(), []);
  const todayString = format(today, 'yyyy-MM-dd');
  const [selectedDate, setSelectedDate] = useState(todayString);

  // Indeks: data -> (employeeId -> typ nieobecności)
  const absenteesByDate = useMemo(() => {
    const map = new Map<string, Map<string, AbsenceType>>();
    absences.forEach((a) => {
      if (!a.date) return;
      const byEmployee = map.get(a.date) ?? new Map<string, AbsenceType>();
      if (!byEmployee.has(a.employeeId)) byEmployee.set(a.employeeId, getAbsenceType(a));
      map.set(a.date, byEmployee);
    });
    return map;
  }, [absences]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    employees.forEach((e) => map.set(e.id, e));
    return map;
  }, [employees]);

  const getAbsentees = (dateString: string): Employee[] => {
    const byEmployee = absenteesByDate.get(dateString);
    if (!byEmployee) return [];
    return Array.from(byEmployee.keys())
      .map((id) => employeeMap.get(id))
      .filter((e): e is Employee => Boolean(e))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'pl'));
  };

  // Dla wcześniejszych dni uwzględniamy także osoby, które od tego czasu odeszły.
  const groupedSelected: GroupedDepartment[] = useMemo(() => {
    const selectedEmployees = selectedDate === todayString ? employees : historicalEmployees;
    const byId = new Map(selectedEmployees.map(employee => [employee.id, employee]));
    const groups = new Map<string, AbsentPerson[]>();
    for (const [employeeId, type] of absenteesByDate.get(selectedDate) ?? []) {
      const employee = byId.get(employeeId);
      if (!employee) continue;
      const dept = employee.department || t('dashboard.noDepartment');
      const list = groups.get(dept) ?? [];
      list.push({ employee, type });
      groups.set(dept, list);
    }
    return Array.from(groups.entries())
      .map(([department, people]) => ({ department, people: people.sort((a, b) => a.employee.fullName.localeCompare(b.employee.fullName, 'pl')) }))
      .sort((a, b) => a.department.localeCompare(b.department, 'pl'));
  }, [absenteesByDate, employees, historicalEmployees, selectedDate, todayString, t]);

  // Ostatnie 7 dni (włącznie z dzisiaj), tylko dni z nieobecnościami
  const last7Days = useMemo(() => {
      return Array.from({ length: 7 }).map((_, i) => {
      const date = subDays(today, 6 - i);
      const dateString = format(date, 'yyyy-MM-dd');
      return { date, dateString, people: getAbsentees(dateString) };
    }).filter((day) => day.people.length > 0);
  }, [absenteesByDate, employeeMap, today]);

  // Statystyki bieżącego miesiąca: dni nieobecności per dział
  const monthStats = useMemo(() => {
    const monthStart = startOfMonth(today);
    const monthEnd = endOfMonth(today);
    const deptCounts = new Map<string, number>();
    let totalDays = 0;
    const peopleThisMonth = new Set<string>();

    absences.forEach((a) => {
      if (!a.date) return;
      const date = parseISO(a.date);
      if (!isWithinInterval(date, { start: monthStart, end: monthEnd })) return;
      const employee = employeeMap.get(a.employeeId);
      if (!employee) return;
      const dept = employee.department || t('dashboard.noDepartment');
      deptCounts.set(dept, (deptCounts.get(dept) ?? 0) + 1);
      peopleThisMonth.add(a.employeeId);
      totalDays += 1;
    });

    return {
      totalDays,
      peopleCount: peopleThisMonth.size,
      departments: Array.from(deptCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
    };
  }, [absences, employeeMap, today, t]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Skeleton className="h-[320px] rounded-3xl lg:col-span-2" />
        <div className="flex flex-col gap-6">
          <Skeleton className="h-[150px] rounded-3xl" />
          <Skeleton className="h-[150px] rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 items-start lg:grid-cols-3 gap-6">
      {/* Nieobecni w wybranym dniu */}
      <Card className="glass-card lg:col-span-2">
        <CardHeader className="space-y-4 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <UserX className="h-5 w-5 text-destructive" />
            <CardTitle className="text-base">{selectedDate === todayString ? t('dashboard.absentToday') : t('dashboard.absentSelectedDay')}</CardTitle>
            <Badge variant="destructive">
              {t('dashboard.peopleShort', { count: groupedSelected.reduce((sum, group) => sum + group.people.length, 0) })}
            </Badge>
          </div>
          <div className="flex flex-wrap items-end gap-2 rounded-xl border bg-muted/30 p-3">
            <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-56">
              <Label htmlFor="absent-overview-date" className="text-xs">{t('dashboard.absenceDate')}</Label>
              <Input id="absent-overview-date" type="date" value={selectedDate} onChange={event => {
                if (event.target.value) setSelectedDate(event.target.value);
              }} className="h-10 w-full" />
            </div>
            <Button type="button" variant="outline" size="sm" className="h-10" onClick={() => setSelectedDate(todayString)} disabled={selectedDate === todayString}>
              {t('dashboard.today')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {groupedSelected.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Users className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">
                {selectedDate === todayString ? t('dashboard.allPresent') : t('dashboard.noAbsencesOnDate')}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {groupedSelected.map((group) => (
                <div key={group.department}>
                  <div className="flex items-center gap-2 mb-2">
                    <Building className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-bold tracking-tight">{group.department}</span>
                    <Badge variant="secondary">{group.people.length}</Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {group.people.map(({ employee: person, type }) => (
                      <div
                        key={person.id}
                        className={cn(
                          'flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1 rounded-xl border p-3',
                          ABSENCE_TYPE_META[type].blink
                        )}
                      >
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold leading-tight [overflow-wrap:anywhere]">
                            {person.fullName}
                          </p>
                          <p className="mt-1 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
                            {person.jobTitle || '—'}{person.manager ? t('dashboard.managerPrefix', { name: person.manager }) : ''}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium">
                          <span className={cn('h-2 w-2 rounded-full', ABSENCE_TYPE_META[type].dot)} />
                          {t(ABSENCE_TYPE_META[type].labelKey)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <Button asChild variant="ghost" size="sm" className="mt-4 -ml-2 text-primary">
            <Link href="/odwiedzalnosc">
              {t('dashboard.manageAttendance')}
              <ChevronRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Ostatnie 7 dni + statystyki miesiąca */}
      <div className="flex flex-col gap-6">
        <Card className="glass-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-blue-500 dark:text-blue-400" />
              <CardTitle className="text-base">{t('dashboard.last7Days')}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {last7Days.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('dashboard.noAbsences7')}
              </p>
            ) : (
              <div className="space-y-2">
                {last7Days.map((day) => (
                  <div
                    key={day.dateString}
                    className={cn(
                      'flex items-start gap-3 rounded-xl border p-2.5',
                      day.dateString === todayString
                        ? 'border-primary/30 bg-primary/5'
                        : 'border-border/50 bg-card/50'
                    )}
                  >
                    <span className="shrink-0 text-xs font-semibold text-muted-foreground w-16 pt-0.5">
                      {format(day.date, 'EEE dd.MM', { locale: dateLocale })}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs leading-relaxed truncate">
                        {day.people.map((p) => p.fullName).join(', ')}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tp('dashboard.people', day.people.length)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                <CardTitle className="text-base">{t('dashboard.monthStats')}</CardTitle>
              </div>
              <span className="text-xs font-medium text-muted-foreground capitalize">
                {format(today, 'LLLL', { locale: dateLocale })}
              </span>
            </div>
            <CardDescription className="text-xs">
              {tp('dashboard.absenceDays', monthStats.totalDays)} • {tp('dashboard.people', monthStats.peopleCount)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {monthStats.departments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('dashboard.noAbsencesMonth')}
              </p>
            ) : (
              <div className="space-y-1.5">
                {monthStats.departments.map((dept) => (
                  <div key={dept.name} className="flex items-center justify-between gap-3">
                    <span className="text-sm truncate">{dept.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="h-1.5 w-16 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary/70"
                          style={{
                            width: `${Math.min(100, (dept.count / (monthStats.departments[0]?.count || 1)) * 100)}%`,
                          }}
                        />
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {tp('dashboard.days', dept.count)}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
