'use client';

import { Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { ListGroup, ListSection } from '@/components/ui/grouped-list';
import { useAppContext } from '@/context/app-context';
import { useI18n } from '@/lib/i18n';

/** Nieodwracalne operacje na całej bazie — celowo z dala od list pracowników. */
export function DangerZoneCard() {
  const { handleDeleteAllHireDates, handleDeleteAllEmployees } = useAppContext();
  const { t } = useI18n();

  const actions = [
    { label: t('employee.deleteHireDates'), description: t('employee.deleteHireDatesDesc'), run: handleDeleteAllHireDates },
    { label: t('employee.deleteAllEmployees'), description: t('employee.deleteAllDesc'), run: handleDeleteAllEmployees },
  ];

  return (
    <ListSection id="danger-zone-title" title={t('employee.dangerZone')} className="max-w-xl">
      <ListGroup>
        {actions.map((action) => (
          <AlertDialog key={action.label}>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="min-h-12 w-full justify-start rounded-none px-4 text-destructive hover:bg-destructive/10 hover:text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                {action.label}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('employee.areYouSure')}</AlertDialogTitle>
                <AlertDialogDescription>{action.description}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={action.run}>
                  {t('employee.continue')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ))}
      </ListGroup>
    </ListSection>
  );
}
