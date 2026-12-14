import type { ReactNode } from 'react';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';

export interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** sentence case, e.g. "Add rate version" */
  title: string;
  /** the object the dialog is about, or who approves it: one line under the title (page 52 ruling 13, C10; never a paragraph) */
  info?: ReactNode;
  /** 720 px for two-column forms; 480 px otherwise */
  wide?: boolean;
  testId?: string;
  /** the form: its red alert on top, Cancel then the primary button at the bottom right */
  children: ReactNode;
}

/**
 * The entry dialog of the Shifts & rates and Valuation pages, on the app's dialog shell (P01 D6, owner 14 Dec 2026): the
 * coloured head with the title and one line under it, the first field focused on open, Esc closes, the body scrolls.
 */
export function FormDialog({ open, onOpenChange, title, info, wide, testId, children }: FormDialogProps) {
  return (
    <DialogShell open={open} onOpenChange={onOpenChange} size={wide ? 'md' : 'sm'} title={title} subtitle={info} testId={testId}>
      {children}
    </DialogShell>
  );
}
