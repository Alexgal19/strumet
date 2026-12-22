import type { Absence, AbsenceType } from './types';
import type { TranslationKey } from './i18n';

export const ABSENCE_TYPES: readonly AbsenceType[] = ['unreported', 'sick', 'vacation'];

/** Nieobecność bez typu (zapisana przed wprowadzeniem typów) traktujemy jak „nie zgłosił na czas”. */
export const DEFAULT_ABSENCE_TYPE: AbsenceType = 'unreported';

export function getAbsenceType(absence: Pick<Absence, 'type'> | undefined | null): AbsenceType {
  const type = absence?.type;
  return type === 'sick' || type === 'vacation' || type === 'unreported' ? type : DEFAULT_ABSENCE_TYPE;
}

interface AbsenceTypeMeta {
  labelKey: TranslationKey;
  /** Klasy stałego podświetlenia (tło + ramka) — definicje w globals.css. */
  tint: string;
  /** Pełna kropka koloru typu. */
  dot: string;
}

export const ABSENCE_TYPE_META: Record<AbsenceType, AbsenceTypeMeta> = {
  unreported: { labelKey: 'employee.absenceTypeUnreported', tint: 'absence-tint absence-tint-unreported', dot: 'bg-red-500' },
  sick: { labelKey: 'employee.absenceTypeSick', tint: 'absence-tint absence-tint-sick', dot: 'bg-yellow-400' },
  vacation: { labelKey: 'employee.absenceTypeVacation', tint: 'absence-tint absence-tint-vacation', dot: 'bg-green-500' },
};
