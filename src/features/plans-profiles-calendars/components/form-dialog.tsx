import { useRef, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** sentence case, e.g. "Add rate version" */
  title: string;
  /** what the record means or who approves it: one muted line under the title (page 52 ruling 13, C10; never a paragraph) */
  info?: ReactNode;
  /** 672 px for two-column forms; 560 px otherwise */
  wide?: boolean;
  testId?: string;
  /** the form: its red alert on top, Cancel then the primary button at the bottom right */
  children: ReactNode;
}

/** Radix links the description by default; a dialog without one says so, so no warning is logged */
const NO_DESCRIPTION = { 'aria-describedby': undefined };

const FIELD = 'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])';

/**
 * The entry dialog of the Setup › Calendars, Profiles and Valuation pages: the title with an optional one-line
 * description under it, the first field focused on open, 40 px controls (pages 43–63 C-2: no compact fields), Esc
 * closes, the body scrolls.
 */
export function FormDialog({ open, onOpenChange, title, info, wide, testId, children }: FormDialogProps) {
  const body = useRef<HTMLDivElement>(null);
  const focusFirstField = (event: Event) => {
    const first = body.current?.querySelector<HTMLElement>(FIELD);
    if (!first) return;
    event.preventDefault();
    first.focus();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('flex max-h-[90vh] flex-col', wide ? 'sm:max-w-2xl' : 'sm:max-w-[560px]')} data-testid={testId} {...(info ? {} : NO_DESCRIPTION)} onOpenAutoFocus={focusFirstField}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {info && <DialogDescription data-testid="form-dialog-info">{info}</DialogDescription>}
        </DialogHeader>
        <div ref={body} className="min-h-0 flex-1 overflow-y-auto px-1 pb-1">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
