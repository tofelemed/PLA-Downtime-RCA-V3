import { useRef, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';

/** Dialog widths of the case pages: md 560 px for short forms, lg 720 px for multi-field editors. */
const SIZE_CLASS = { md: 'sm:max-w-[560px]', lg: 'sm:max-w-[720px]' } as const;

const FIRST_FIELD = 'input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button[role=combobox]:not([disabled])';

export interface ToolDialogProps {
  title: string;
  /** what the dialog is for, in one short line under the title (page 19 ruling 26: no ⓘ in a dialog title) */
  description?: ReactNode;
  size?: keyof typeof SIZE_CLASS;
  /** the primary verb, e.g. "Add cause" */
  submitLabel: string;
  submitDisabled?: boolean;
  submitTestId?: string;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}

/**
 * The form dialog of the analysis tools: sentence-case title with what it is for in one line under it, labelled fields,
 * Cancel left of the primary action. The first field gets focus on open, Esc / Cancel close, Enter in a one-line field
 * submits.
 */
export function ToolDialog({ title, description, size = 'md', submitLabel, submitDisabled, submitTestId, onSubmit, onClose, children }: ToolDialogProps) {
  const form = useRef<HTMLFormElement>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!submitDisabled) onSubmit();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn('max-h-[90vh] overflow-y-auto', SIZE_CLASS[size])}
        onOpenAutoFocus={(event) => {
          const first = form.current?.querySelector<HTMLElement>(FIRST_FIELD);
          if (!first) return;
          event.preventDefault();
          first.focus();
        }}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <ControlPlaceProvider place={null}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <form ref={form} className="space-y-4" onSubmit={submit} noValidate>
            <div className="grid gap-3">{children}</div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitDisabled} data-testid={submitTestId}>
                {submitLabel}
              </Button>
            </DialogFooter>
          </form>
        </ControlPlaceProvider>
      </DialogContent>
    </Dialog>
  );
}
