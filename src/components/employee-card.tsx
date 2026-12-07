"use client";

import React, { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MoreHorizontal, Edit, UserX, RotateCcw, Trash2, Briefcase, Mail, CalendarX, Send, CheckCheck,
} from "lucide-react";
import type { Employee } from "@/lib/types";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { isOnVacation, parseMaybeDate, formatDate } from "@/lib/date";
import { EmployeeSummary } from "./employee-summary";
import { getStatusColor } from "@/lib/legalization-statuses";
import { useI18n } from "@/lib/i18n";

const isPlannedTermination = (employee: Employee): boolean => {
  const planned = parseMaybeDate(employee.plannedTerminationDate);
  if (!planned) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return planned.setHours(0, 0, 0, 0) >= today.getTime();
};

// Deterministic tonal avatar styling (refined, high-craft palette)
const AVATAR_COLORS = [
  'bg-primary/10 text-primary border border-primary/20',
  'bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/20',
  'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20',
  'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20',
  'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20',
];

const ACTION_W = 76;

function getAvatarColor(name: string): string {
  const code = (name.charCodeAt(0) || 0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[code];
}

function LegalizationBadge({ status }: { status: string | undefined }) {
  if (!status || status === 'Brak') return null;
  const color = getStatusColor(status);
  return (
    <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold', color)}>
      {status}
    </span>
  );
}

interface EmployeeCardProps {
  employee: Employee;
  onEdit?: () => void;
  onTerminate?: () => void;
  onRestore?: () => void;
  onToggleViberSent?: () => void;
  onDeletePermanently?: () => void;
  onLegalizationEmail?: () => void;
  onAbsenceEmail?: () => void;
  isAbsentToday?: boolean;
  onToggleAbsenceToday?: () => void;
}

export const EmployeeCard = React.memo(function EmployeeCard({
  employee,
  onEdit,
  onTerminate,
  onRestore,
  onToggleViberSent,
  onDeletePermanently,
  onLegalizationEmail,
  onAbsenceEmail,
  isAbsentToday,
  onToggleAbsenceToday,
}: EmployeeCardProps) {
  const { t } = useI18n();
  const initial = employee.fullName?.charAt(0)?.toUpperCase() ?? '?';
  const avatarColor = getAvatarColor(employee.fullName ?? '');
  const onVacation = isOnVacation(employee.vacationStartDate, employee.vacationEndDate);
  const plannedTerm = isPlannedTermination(employee);

  // --- Swipe (strefa kciuka): w lewo -> akcje, w prawo -> nieobecność ---
  const [revealed, setRevealed] = useState<'start' | 'end' | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragX, setDragX] = useState(0);
  const startPos = React.useRef({ x: 0, y: 0 });
  const axis = React.useRef<'x' | 'y' | null>(null);

  const endActionsCount = (onTerminate ? 1 : 0) + (onRestore ? 1 : 0);
  const maxRight = endActionsCount * ACTION_W;
  const maxLeft = onToggleAbsenceToday ? ACTION_W : 0;

  const baseX = revealed === 'end' ? -maxRight : revealed === 'start' ? maxLeft : 0;
  const x = dragging ? dragX : baseX;

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    startPos.current = { x: t.clientX, y: t.clientY };
    axis.current = null;
    setDragging(true);
    setDragX(baseX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const t = e.touches[0];
    const dx = t.clientX - startPos.current.x;
    const dy = t.clientY - startPos.current.y;
    if (!axis.current) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) axis.current = 'x';
      else if (Math.abs(dy) > 8) axis.current = 'y';
    }
    if (axis.current !== 'x') return;
    setDragX(Math.min(maxLeft, Math.max(-maxRight, baseX + dx)));
  };

  const handleTouchEnd = () => {
    setDragging(false);
    if (axis.current === 'x') {
      if (dragX <= -ACTION_W * 0.45 && maxRight > 0) {
        setRevealed('end');
        haptic(5);
      } else if (dragX >= ACTION_W * 0.45 && maxLeft > 0) {
        setRevealed('start');
        haptic(5);
      } else {
        setRevealed(null);
      }
    }
    setDragX(0);
  };

  const handleCardClick = () => {
    if (revealed) {
      setRevealed(null);
      return;
    }
    onEdit?.();
  };

  const runAction = (action: () => void) => {
    haptic(15);
    setRevealed(null);
    action();
  };

  return (
    <div
      className="group relative overflow-hidden rounded-xl border border-border shadow-sm select-none touch-pan-y"
    >
      {/* Akcja: nieobecność (odsłaniana przesunięciem w prawo) */}
      {onToggleAbsenceToday && (
        <div className="absolute inset-y-0 left-0 z-0 flex">
          <button
            onClick={(e) => {
              e.stopPropagation();
              haptic(10);
              onToggleAbsenceToday();
            }}
            className={cn(
              'flex w-[76px] flex-col items-center justify-center gap-1 text-xs font-semibold text-white transition-colors',
              isAbsentToday ? 'bg-muted-foreground' : 'bg-primary'
            )}
          >
            <CalendarX className="h-4 w-4" />
            {isAbsentToday ? t('employee.present') : t('employee.absent')}
          </button>
        </div>
      )}

      {/* Akcje: zwolnij / przywróć (odsłaniane przesunięciem w lewo) */}
      {maxRight > 0 && (
        <div className="absolute inset-y-0 right-0 z-0 flex">
          {onRestore && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                runAction(onRestore);
              }}
              className="flex w-[76px] flex-col items-center justify-center gap-1 bg-emerald-600 text-xs font-semibold text-white"
            >
              <RotateCcw className="h-4 w-4" />
              {t('common.restore')}
            </button>
          )}
          {onTerminate && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                runAction(onTerminate);
              }}
              className="flex w-[76px] flex-col items-center justify-center gap-1 bg-amber-600 text-xs font-semibold text-white"
            >
              <UserX className="h-4 w-4" />
              {t('employee.terminate')}
            </button>
          )}
        </div>
      )}

      {/* Zawartość karty */}
      <div
        onClick={handleCardClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={cn(
          'relative z-10 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2.5 bg-card p-3.5 transition-colors cursor-pointer hover:bg-muted/30',
          onVacation && 'animate-vacation-blink',
          onToggleViberSent && (employee.viberSent ? '!bg-emerald-500/15' : 'animate-viber-blink')
        )}
        style={{
          transform: `translateX(${x}px)`,
          transition: dragging ? 'none' : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Avatar */}
        <div className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
          avatarColor
        )}>
          {initial}
        </div>

        {/* Info */}
        <div className="min-w-0 self-center">
          <p className="break-words text-sm font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">{employee.fullName}</p>
        </div>

        {/* Metadane i akcje pozostają pod nazwiskiem także na wąskich ekranach. */}
        <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-border/60 pt-2 pr-10">
          <div className="min-w-0 flex-1 basis-[140px]">
            <p className="break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
              {employee.department}{employee.jobTitle ? ` · ${employee.jobTitle}` : ''}
            </p>
          </div>
          {(onVacation || plannedTerm) && (
            <div className="flex flex-wrap items-center gap-1">
              {onVacation && (
                <span
                  className="animate-pulse inline-flex rounded-full bg-pink-500 px-2 py-0.5 text-xs font-semibold text-white"
                  title={employee.vacationEndDate ? t('employee.onVacationUntil', { date: formatDate(employee.vacationEndDate) }) : t('employee.onVacation')}
                >
                  {t('employee.onVacationBadge')}
                </span>
              )}
              {plannedTerm && (
                <span
                  className="inline-flex rounded-full border border-orange-500/60 px-2 py-0.5 text-xs font-semibold text-orange-600 dark:text-orange-400"
                  title={t('employee.plannedTermination', { date: formatDate(employee.plannedTerminationDate) })}
                >
                  {t('employee.leaving')}
                </span>
              )}
            </div>
          )}
          <LegalizationBadge status={employee.legalizationStatus} />

        {/* Quick "Nieobecny dziś" toggle */}
        {onToggleAbsenceToday && (
          <button
            className={cn(
              'flex shrink-0 min-h-[44px] items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors',
              isAbsentToday
                ? 'border-destructive/40 bg-destructive text-destructive-foreground'
                : 'border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive'
            )}
            title={isAbsentToday ? t('employee.absentTodayUndo') : t('employee.markAbsentToday')}
            onClick={(e) => {
              e.stopPropagation();
              haptic(10);
              onToggleAbsenceToday();
            }}
          >
            <UserX className="h-4 w-4" />
            {isAbsentToday ? t('employee.absent') : t('employee.absentShort')}
          </button>
        )}

        {/* Actions menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="absolute bottom-1.5 right-1.5 flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={e => e.stopPropagation()}
            >
              <MoreHorizontal className="h-4 w-4" />
              <span className="sr-only">{t('common.actions')}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{t('common.actions')}</DropdownMenuLabel>
            {onEdit && (
              <DropdownMenuItem onSelect={onEdit}>
                <Edit className="mr-2 h-4 w-4" />{t('common.edit')}
              </DropdownMenuItem>
            )}
            {onLegalizationEmail && (
              <DropdownMenuItem onSelect={onLegalizationEmail}>
                <Mail className="mr-2 h-4 w-4" />{t('employee.legalizationRequest')}
              </DropdownMenuItem>
            )}
            {onAbsenceEmail && (
              <DropdownMenuItem onSelect={onAbsenceEmail}>
                <Mail className="mr-2 h-4 w-4" />{t('employee.reportAbsence')}
              </DropdownMenuItem>
            )}
            <EmployeeSummary employee={employee}>
              <DropdownMenuItem onSelect={e => e.preventDefault()}>
                <Briefcase className="mr-2 h-4 w-4" />{t('employee.generateSummary')}
              </DropdownMenuItem>
            </EmployeeSummary>
            <DropdownMenuSeparator />
            {onRestore && (
              <DropdownMenuItem onSelect={onRestore}>
                <RotateCcw className="h-4 w-4" />{t('common.restore')}
              </DropdownMenuItem>
            )}
            {onToggleViberSent && (
              employee.viberSent ? (
                <DropdownMenuItem onSelect={onToggleViberSent} className="text-emerald-700 dark:text-emerald-400">
                  <CheckCheck className="h-4 w-4" />{t('employee.viberSent')}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={onToggleViberSent} className="text-destructive">
                  <Send className="h-4 w-4" />{t('employee.viberNotSent')}
                </DropdownMenuItem>
              )
            )}
            {onTerminate && (
              <DropdownMenuItem onSelect={onTerminate} className="text-destructive">
                <UserX className="h-4 w-4" />{t('employee.terminate')}
              </DropdownMenuItem>
            )}
            {onDeletePermanently && (
              <DropdownMenuItem onSelect={onDeletePermanently} className="text-destructive">
                <Trash2 className="h-4 w-4" />{t('employee.deletePermanently')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </div>
    </div>
  );
});

EmployeeCard.displayName = "EmployeeCard";
