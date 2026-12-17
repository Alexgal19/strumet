import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EmployeeNoteButton } from '@/components/employee-note-button';
import type { Employee } from '@/lib/types';

const pushNote = vi.hoisted(() => vi.fn());
vi.mock('@/lib/firebase', () => ({ getFirebaseServices: () => ({ db: {} }) }));
vi.mock('firebase/database', () => ({ ref: (_db: unknown, path: string) => path, push: pushNote }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

describe('EmployeeNoteButton', () => {
  beforeEach(() => pushNote.mockReset().mockResolvedValue({}));
  it('saves a dated note for the selected employee', async () => {
    render(<EmployeeNoteButton employee={{ id: 'emp-1', fullName: 'Anna Kowalska' } as Employee} />);
    fireEvent.click(screen.getByRole('button', { name: 'Uwagi' }));
    fireEvent.change(screen.getByLabelText('Data uwagi'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Treść uwagi'), { target: { value: '  Informacja  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz uwagę' }));
    await waitFor(() => expect(pushNote).toHaveBeenCalledWith('employeeNotes', expect.objectContaining({ employeeId: 'emp-1', employeeFullName: 'Anna Kowalska', date: '2026-12-10', text: 'Informacja', createdAt: expect.any(String) })));
  });
  it('does not save an empty note', () => {
    render(<EmployeeNoteButton employee={{ id: 'emp-1', fullName: 'Anna Kowalska' } as Employee} />);
    fireEvent.click(screen.getByRole('button', { name: 'Uwagi' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz uwagę' }));
    expect(pushNote).not.toHaveBeenCalled();
  });
});
