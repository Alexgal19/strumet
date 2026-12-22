'use client';

import React, { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Initials, StatusChip } from '@/components/ui/grouped-list';
import { Employee, Absence } from '@/lib/types';
import { getAbsenceType } from '@/lib/absence-types';
import { startOfMonth, endOfMonth, eachDayOfInterval, format, isWeekend, isSameDay, getDay } from 'date-fns';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { haptic } from '@/lib/haptics';
import { ChevronRight, UserX } from 'lucide-react';

interface EmployeeAttendanceCardProps {
    employee: Employee;
    absences: Absence[];
    currentDate: Date;
    holidays: Date[];
    onToggleAbsence: (employeeId: string, date: string, isAbsent: boolean) => void;
}

/** Wiersz listy obecności; kalendarz miesiąca rozwija się po dotknięciu. */
export const EmployeeAttendanceCard: React.FC<EmployeeAttendanceCardProps> = ({
    employee,
    absences,
    currentDate,
    holidays,
    onToggleAbsence,
}) => {
    const { t, tp, dateLocale } = useI18n();
    const [open, setOpen] = useState(false);
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
    // Kalendarz zaczyna się od poniedziałku.
    const leadingBlanks = (getDay(monthStart) + 6) % 7;

    const employeeAbsences = useMemo(() => {
        return absences.filter(a => a.employeeId === employee.id);
    }, [absences, employee.id]);

    const totalAbsencesInMonth = useMemo(() => {
         return employeeAbsences.filter(a => {
            const absenceDate = new Date(a.date);
            return absenceDate >= monthStart && absenceDate <= monthEnd;
        }).length;
    }, [employeeAbsences, monthStart, monthEnd]);

    const workingDaysInMonth = useMemo(() => {
        return days.filter(day => !isWeekend(day) && !holidays.some(h => isSameDay(h, day))).length;
    }, [days, holidays]);

    const absencePercentage = workingDaysInMonth > 0 ? (totalAbsencesInMonth / workingDaysInMonth) * 100 : 0;

    const handleDayClick = (day: Date) => {
        const dateString = format(day, 'yyyy-MM-dd');
        const isCurrentlyAbsent = employeeAbsences.some(a => a.date === dateString);
        haptic(10);
        onToggleAbsence(employee.id, dateString, isCurrentlyAbsent);
    }

    const todayString = format(new Date(), 'yyyy-MM-dd');
    const isAbsentToday = employeeAbsences.some(a => a.date === todayString);
    const todayLabel = isAbsentToday ? t('attendance.markedAbsentTodayClickTo') : t('attendance.markAsAbsentToday');

    return (
        <div>
            <div className="flex items-center gap-2 pl-3 pr-2">
                <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-1.5 text-left">
                    <Initials name={employee.fullName} />
                    <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[15px] font-medium leading-snug [overflow-wrap:anywhere]">{employee.fullName}</span>
                        <span className="block truncate text-[13px] text-muted-foreground">{[employee.department, employee.jobTitle].filter(Boolean).join(' · ')}</span>
                    </span>
                    {totalAbsencesInMonth > 0 && <StatusChip tone="gray">{tp('dashboard.days', totalAbsencesInMonth)}</StatusChip>}
                    <ChevronRight className={cn('h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform', open && 'rotate-90')} />
                </button>
                <Button
                    variant={isAbsentToday ? 'destructive' : 'ghost'}
                    size="icon"
                    className={cn('h-11 w-11 shrink-0 rounded-full', !isAbsentToday && 'text-muted-foreground')}
                    title={todayLabel}
                    aria-label={todayLabel}
                    aria-pressed={isAbsentToday}
                    onClick={() => {
                        haptic(10);
                        onToggleAbsence(employee.id, todayString, isAbsentToday);
                    }}
                >
                    <UserX className="h-5 w-5" />
                </Button>
            </div>

            {open && (
                <div className="px-3 pb-3">
                    <div className="mx-auto max-w-sm">
                        <div aria-hidden="true" className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase text-muted-foreground">
                            {Array.from({ length: 7 }, (_, i) => (
                                <span key={i}>{format(new Date(2024, 0, 1 + i), 'EEEEEE', { locale: dateLocale })}</span>
                            ))}
                        </div>
                        <div className="mt-1 grid grid-cols-7 gap-0.5">
                            {Array.from({ length: leadingBlanks }, (_, i) => <span key={`blank-${i}`} />)}
                            {days.map(day => {
                                const dateString = format(day, 'yyyy-MM-dd');
                                const absence = employeeAbsences.find(a => a.date === dateString);
                                const isAbsent = !!absence;
                                const absenceType = getAbsenceType(absence);
                                const isOff = isWeekend(day) || holidays.some(h => isSameDay(h, day));

                                return (
                                    <Button
                                        key={dateString}
                                        variant={isAbsent && absenceType === 'unreported' ? 'destructive' : 'ghost'}
                                        size="icon"
                                        aria-pressed={isAbsent}
                                        className={cn(
                                            'mx-auto h-10 w-10 rounded-full text-sm tabular-nums',
                                            isOff && !isAbsent && 'text-muted-foreground/60',
                                            dateString === todayString && 'ring-2 ring-primary/50',
                                            absenceType === 'sick' && isAbsent && 'bg-yellow-400 text-black hover:bg-yellow-400/90',
                                            absenceType === 'vacation' && isAbsent && 'bg-green-500 text-white hover:bg-green-500/90'
                                        )}
                                        onClick={() => handleDayClick(day)}
                                    >
                                        {format(day, 'd')}
                                    </Button>
                                )
                            })}
                        </div>
                        <p className="mt-2 flex justify-between text-xs text-muted-foreground">
                            <span>{t('attendance.absences')} <strong>{totalAbsencesInMonth}</strong></span>
                            <span>{t('attendance.absenceRate')} <strong>{absencePercentage.toFixed(2)}%</strong></span>
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};
