'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { push, ref } from 'firebase/database';
import { MessageSquareText } from 'lucide-react';
import { getFirebaseServices } from '@/lib/firebase';
import type { Employee } from '@/lib/types';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export function EmployeeNoteButton({ employee }: { employee: Employee }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  async function saveNote() {
    if (saving) return;
    if (!date || !text.trim()) {
      toast({ variant: 'destructive', title: t('common.error'), description: t('employee.noteRequired') });
      return;
    }
    setSaving(true);
    try {
      const services = getFirebaseServices();
      if (!services) throw new Error('Firebase unavailable');
      await push(ref(services.db, 'employeeNotes'), {
        employeeId: employee.id,
        employeeFullName: employee.fullName,
        date,
        text: text.trim(),
        createdAt: new Date().toISOString(),
      });
      setText('');
      setOpen(false);
      toast({ title: t('employee.noteSaved') });
    } catch {
      toast({ variant: 'destructive', title: t('common.error'), description: t('employee.noteSaveFailed') });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5">
          <MessageSquareText className="h-3.5 w-3.5" />{t('employee.notesButton')}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="employee-note-date">{t('employee.noteDate')}</Label>
          <Input id="employee-note-date" type="date" value={date} onChange={event => setDate(event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="employee-note-text">{t('employee.noteText')}</Label>
          <Textarea id="employee-note-text" value={text} onChange={event => setText(event.target.value)} maxLength={4000} />
        </div>
        <Button type="button" onClick={saveNote} disabled={saving} className="w-full">{t('employee.noteSave')}</Button>
      </PopoverContent>
    </Popover>
  );
}
