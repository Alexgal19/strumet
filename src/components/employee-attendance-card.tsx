
'use client';

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Employee, Absence } from '@/lib/types';
import { getAbsenceType } from '@/lib/absence-types';
import { startOfMonth, endOfMonth, eachDayOfInterval, format, isWeekend, isSameDay } from 'date-fns';
import { getDateLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { haptic } from '@/lib/haptics';
import { UserX } from 'lucide-react';

import { t } from '@/lib/i18n';
interface EmployeeAttendanceCardProps {
    employee: Employee;
    absences: Absence[];
    currentDate: Date;
    holidays: Date[];
    onToggleAbsence: (employeeId: string, date: string, isAbsent: boolean) => void;
}

export const EmployeeAttendanceCard: React.FC<EmployeeAttendanceCardProps> = ({
    employee,
    absences,
    currentDate,
    holidays,
    onToggleAbsence,
}) => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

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

    return (
        <Card className="flex flex-col">
            <CardHeader className="space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-start justify-between gap-2">
                    <div className="min-w-0">
                        <CardTitle className="text-base truncate">{employee.fullName}</CardTitle>
                        <CardDescription className="text-xs truncate">{employee.jobTitle} - {employee.department}</CardDescription>
                    </div>
                    <Button
                        variant={isAbsentToday ? 'destructive' : 'outline'}
                        size="sm"
                        className={cn('shrink-0 h-10 sm:h-8 w-full sm:w-auto gap-1.5', !isAbsentToday && 'text-muted-foreground')}
                        title={isAbsentToday ? t('attendance.markedAbsentTodayClickTo') : t('attendance.markAsAbsentToday')}
                        onClick={() => {
                            haptic(10);
                            onToggleAbsence(employee.id, todayString, isAbsentToday);
                        }}
                    >
                        <UserX className="h-4 w-4" />
                        {isAbsentToday ? t('attendance.absentToday') : t('attendance.absent')}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="flex-grow">
                <div className="grid grid-cols-7 gap-0.5 md:gap-1">
                    {days.map(day => {
                        const dateString = format(day, 'yyyy-MM-dd');
                        const absence = employeeAbsences.find(a => a.date === dateString);
                        const isAbsent = !!absence;
                        const absenceType = getAbsenceType(absence);
                        const isHoliday = holidays.some(h => isSameDay(h, day));
                        const isWknd = isWeekend(day);
                        
                        return (
                            <Button
                                key={dateString}
                                variant={isAbsent && absenceType === 'unreported' ? 'destructive' : isAbsent ? 'outline' : isWknd || isHoliday ? 'ghost' : 'outline'}
                                size="icon"
                                className={cn(
                                    "h-10 w-full max-w-10 md:h-8 md:w-8 rounded-full text-sm md:text-xs",
                                    (isWknd || isHoliday) && !isAbsent && "text-muted-foreground",
                                    isAbsent && absenceType === 'unreported' && "text-destructive-foreground",
                                    absenceType === 'sick' && isAbsent && "border-yellow-500 bg-yellow-400 text-black hover:bg-yellow-400/90",
                                    absenceType === 'vacation' && isAbsent && "border-green-600 bg-green-500 text-white hover:bg-green-500/90"
                                )}
                                onClick={() => handleDayClick(day)}
                            >
                                {format(day, 'd')}
                            </Button>
                        )
                    })}
                </div>
            </CardContent>
            <CardFooter className="text-xs text-muted-foreground justify-between">
                <div className="flex items-center gap-1">
                    <UserX className="h-3 w-3"/>
                    <span>{t('attendance.absences')} <strong>{totalAbsencesInMonth}</strong></span>
                </div>
                 <span>{t('attendance.absenceRate')} <strong>{absencePercentage.toFixed(2)}%</strong></span>
            </CardFooter>
        </Card>
    );
};
