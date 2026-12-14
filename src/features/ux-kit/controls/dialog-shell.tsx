import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPortal, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ActionIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { focusFirstFieldOf } from '../focus-first-field';
import { Button } from './button';
import { ControlPlaceProvider } from './control-place';
import {
  DIALOG_BODY_CLASS,
  DIALOG_CLOSE_CLASS,
  DIALOG_FOOT_CLASS,
  DIALOG_FRAME_CLASS,
  DIALOG_HEAD_CLASS,
  DIALOG_SUBTITLE_CLASS,
  DIALOG_TITLE_CLASS,
  DIALOG_WIDTH_CLASS,
  type DialogShellSize,
} from './dialog-shell-classes';

const PLACE_CLASS =
  'fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]';

type ContentProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Content>;

export interface DialogShellProps {
  /** controlled usage; omit both and pass `trigger` for an uncontrolled dialog */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** uncontrolled usage: the element that opens the dialog (rendered `asChild`) */
  trigger?: ReactNode;
  /** 480 px (confirm, small form, default) · 720 px (form) · 880 px (table, comparison) */
  size?: DialogShellSize;
  title: ReactNode;
  /** opt-in: a small element on the title's line, after the title (e.g. an ⓘ) */
  titleAside?: ReactNode;
  /** the object the dialog is about, on one line under the title ("HDPE Extruder 1 · 11 Dec, Day shift") */
  subtitle?: ReactNode;
  /** the body; it scrolls inside the dialog */
  children: ReactNode;
  /** the buttons, Secondary then the one Primary; right-aligned, labels never wrap */
  footer?: ReactNode;
  testId?: string;
  /** Radix content handlers (Esc, outside press); on open the body's first field takes focus unless `onOpenAutoFocus` says otherwise */
  contentProps?: Pick<ContentProps, 'onOpenAutoFocus' | 'onCloseAutoFocus' | 'onEscapeKeyDown' | 'onInteractOutside'>;
}

function DialogShellHead({ title, titleAside, subtitle }: Pick<DialogShellProps, 'title' | 'titleAside' | 'subtitle'>) {
  return (
    <div className={DIALOG_HEAD_CLASS}>
      <div className="min-w-0 flex-1 py-1">
        <div className="flex items-center gap-1.5">
          <DialogTitle className={DIALOG_TITLE_CLASS}>{title}</DialogTitle>
          {titleAside}
        </div>
        {subtitle && <DialogDescription className={DIALOG_SUBTITLE_CLASS}>{subtitle}</DialogDescription>}
      </div>
      <DialogClose asChild>
        <Button type="button" variant="ghost" size="icon" className={DIALOG_CLOSE_CLASS}>
          <ActionIcon.close aria-hidden="true" />
          <span className="sr-only">Close</span>
        </Button>
      </DialogClose>
    </div>
  );
}

/**
 * The app's dialog shell (P01 D6) on ui/dialog: a primary-colour head with the title, the object under it and a
 * close button; a body that scrolls inside; a foot with the buttons on the right. Radix keeps the focus trap, Esc,
 * outside press and focus return; on open the body's first field takes focus (else the close button).
 *
 * @example
 * <DialogShell open={open} onOpenChange={setOpen} size="md" title="Propose adjustment" subtitle="HDPE Extruder 1 · 11 Dec"
 *   footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={submit}>Submit for approval</Button></>}>
 *   <ProposalForm … />
 * </DialogShell>
 */
export function DialogShell({ open, onOpenChange, trigger, size = 'sm', footer, testId, contentProps, children, ...head }: DialogShellProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className={cn(PLACE_CLASS, DIALOG_FRAME_CLASS, DIALOG_WIDTH_CLASS[size])}
          data-testid={testId}
          {...contentProps}
          onOpenAutoFocus={contentProps?.onOpenAutoFocus ?? focusFirstFieldOf}
          {...(head.subtitle ? {} : { 'aria-describedby': undefined })}
        >
          <ControlPlaceProvider place={null}>
            <DialogShellHead {...head} />
            <div className={DIALOG_BODY_CLASS}>{children}</div>
            {footer && <div className={DIALOG_FOOT_CLASS}>{footer}</div>}
          </ControlPlaceProvider>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
