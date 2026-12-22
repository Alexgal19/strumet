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
import { EmployeeSummary } from "./employee-summary";
import { EmployeeStatusChip } from "./employee-status-chip";
import { Initials } from "./ui/grouped-list";
import { useI18n } from "@/lib/i18n";

const ACTION_W = 76;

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
  className?: string;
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
  className,
}: EmployeeCardProps) {
  const { t } = useI18n();

  // --- Swipe (strefa kciuka): w lewo -> akcje, w prawo -> nieobecność ---
  const [revealed, setRevealed] = useState<'start' | 'end' | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragX, setDragX] = useState(0);
  const startPos = React.useRef({ x: 0, y: 0 });
  const axis = React.useRef<'x' | 'y' | null>(null);

  const endActionsCount = (onTerminate ? 1 : 0) + (onRestore ? 1 : 0) + (onToggleViberSent ? 1 : 0);
  const maxRight = endActionsCount * ACTION_W;
  const maxLeft = onToggleAbsenceToday ? ACTION_W : 0;

  const baseX = revealed === 'end' ? -maxRight : revealed === 'start' ? maxLeft : 0;
  const x = dragging ? dragX : baseX;

  // Przyciski pod wierszem są ukryte w spoczynku — inaczej prześwitują na krawędziach.
  const hideActions = cn('transition-[visibility] duration-200', x === 0 && 'invisible');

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
    <div className={cn('group relative select-none touch-pan-y overflow-hidden bg-card', className)}>
      {/* Akcja: nieobecność (odsłaniana przesunięciem w prawo) */}
      {onToggleAbsenceToday && (
        <div className={cn('absolute inset-y-0 left-0 z-0 flex', hideActions)}>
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
        <div className={cn('absolute inset-y-0 right-0 z-0 flex', hideActions)}>
          {onToggleViberSent && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                runAction(onToggleViberSent);
              }}
              className={cn('flex w-[76px] flex-col items-center justify-center gap-1 text-xs font-semibold text-white', employee.viberSent ? 'bg-zinc-500' : 'bg-violet-600')}
            >
              {employee.viberSent ? <CheckCheck className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              Viber
            </button>
          )}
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
        className="relative z-10 flex min-h-[60px] min-w-0 cursor-pointer items-center gap-3 bg-card py-1.5 pl-3 pr-1 active:bg-muted"
        style={{
          transform: `translateX(${x}px)`,
          transition: dragging ? 'none' : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <Initials name={employee.fullName ?? ''} />

        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] font-medium leading-snug [overflow-wrap:anywhere]">{employee.fullName}</p>
          <div className="flex min-w-0 items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
              {[employee.department, employee.jobTitle].filter(Boolean).join(' · ')}
            </p>
            <EmployeeStatusChip employee={employee} isAbsentToday={isAbsentToday} showViber={!!onToggleViberSent} />
          </div>
        </div>

        {/* Actions menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex h-11 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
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
            {onToggleAbsenceToday && (
              <DropdownMenuItem onSelect={() => { haptic(10); onToggleAbsenceToday(); }}>
                <CalendarX className="mr-2 h-4 w-4" />{isAbsentToday ? t('employee.absentTodayUndo') : t('employee.markAbsentToday')}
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
  );
});

EmployeeCard.displayName = "EmployeeCard";
