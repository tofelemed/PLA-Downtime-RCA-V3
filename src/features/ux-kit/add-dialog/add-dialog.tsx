import type { ReactNode } from 'react';
import { DialogShell } from '../controls/dialog-shell';

export interface AddDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** opt-in: the object the record is added to, on one line under the title in the head */
  description?: ReactNode;
  /** opt-in: a small element on the title's line, after the title (e.g. an ⓘ instead of a description paragraph) */
  titleAside?: ReactNode;
  /** wider content (720 px instead of 480 px) for forms with two columns */
  wide?: boolean;
  testId?: string;
  /** the form: its red alert on top, its own submit button at the bottom */
  children: ReactNode;
}

/**
 * The "+ Add …" dialog of a Setup table page (SETUP_UX_FIXES Phase 4) on the app's `DialogShell` (P01 D6): a small
 * record's form opened from the page header, scrolling inside the dialog when it is long, its first field focused.
 * The form shows a refusal as the red alert at its top (the dialog stays open, input kept) and reports a success
 * itself (toast, or the result dialog through `useAddDialog().saved`).
 *
 * @example
 * <AddDialog open={add.isOpen} onOpenChange={add.setOpen} title="Add dictionary entry"><DictionaryEntryForm … /></AddDialog>
 */
export function AddDialog({ open, onOpenChange, title, description, titleAside, wide, testId, children }: AddDialogProps) {
  return (
    <DialogShell
      open={open}
      onOpenChange={onOpenChange}
      size={wide ? 'md' : 'sm'}
      title={title}
      titleAside={titleAside}
      subtitle={description}
      testId={testId}
    >
      {children}
    </DialogShell>
  );
}
