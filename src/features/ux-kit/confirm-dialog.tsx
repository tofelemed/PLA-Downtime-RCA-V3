import { useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Cancel as AlertDialogCancel } from '@radix-ui/react-alert-dialog';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { Button } from './controls/button';
import {
  DIALOG_BODY_CLASS,
  DIALOG_FOOT_CLASS,
  DIALOG_FRAME_CLASS,
  DIALOG_HEAD_CLASS,
  DIALOG_SUBTITLE_CLASS,
  DIALOG_TITLE_CLASS,
  DIALOG_WIDTH_CLASS,
} from './controls/dialog-shell-classes';
import { DisabledReason } from './disabled-reason';
import { ControlPlaceProvider } from './controls/control-place';

/** Dialog widths (P01 D6): sm 480 px for confirms (default), md 720 px when the body holds a short form or a summary. */
const SIZE_CLASS = { sm: DIALOG_WIDTH_CLASS.sm, md: DIALOG_WIDTH_CLASS.md } as const;
const sizeClass = (size: keyof typeof SIZE_CLASS = 'sm') => SIZE_CLASS[size];

export interface ConfirmDialogProps {
  /** controlled usage; omit together with `onOpenChange` and pass `trigger` instead */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** uncontrolled usage: the element that opens the dialog (rendered `asChild`) */
  trigger?: ReactNode;
  title: string;
  /** opt-in: the object the action is about, on one line under the title in the head */
  subtitle?: ReactNode;
  description?: ReactNode;
  /** the verb of the action, e.g. "Retire profile" (never "OK" / "Yes") */
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** a returned promise keeps the dialog open and busy; it closes on resolve and stays open on reject */
  onConfirm: () => void | Promise<unknown>;
  busy?: boolean;
  confirmDisabled?: boolean;
  /** shown next to the buttons (and linked to the confirm button) while `confirmDisabled` is set */
  confirmDisabledReason?: string;
  /** extra content between description and buttons, e.g. a required reason field */
  children?: ReactNode;
  size?: keyof typeof SIZE_CLASS;
  /** the element focused on open instead of the default (Cancel / confirm), e.g. a required reason field */
  initialFocus?: RefObject<HTMLElement>;
}

const isPromise = (value: unknown): value is Promise<unknown> =>
  typeof value === 'object' && value !== null && typeof (value as { then?: unknown }).then === 'function';

function useOpenState(open: boolean | undefined, onOpenChange: ((open: boolean) => void) | undefined) {
  const [innerOpen, setInnerOpen] = useState(false);
  const isOpen = open ?? innerOpen;
  const setOpen = (next: boolean) => {
    if (open === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  };
  return [isOpen, setOpen] as const;
}

function usePendingConfirm(onConfirm: ConfirmDialogProps['onConfirm'], close: () => void) {
  const [pending, setPending] = useState(false);
  const confirm = async () => {
    const result = onConfirm();
    if (!isPromise(result)) return close();
    setPending(true);
    try {
      await result;
      close();
    } catch {
      // the caller owns the error message (toast / inline); the dialog stays open so the user can retry
    } finally {
      setPending(false);
    }
  };
  return { pending, confirm };
}

function ConfirmDialogHead({ title, subtitle }: Pick<ConfirmDialogProps, 'title' | 'subtitle'>) {
  return (
    <div className={DIALOG_HEAD_CLASS}>
      <div className="min-w-0 flex-1 py-1">
        <AlertDialogTitle className={DIALOG_TITLE_CLASS}>{title}</AlertDialogTitle>
        {subtitle && <p className={DIALOG_SUBTITLE_CLASS}>{subtitle}</p>}
      </div>
    </div>
  );
}

/**
 * Confirmation for destructive or irreversible actions, on ui/alert-dialog. The confirm button names
 * the action; while `onConfirm`'s promise runs it shows a spinner and the dialog cannot be dismissed.
 * Destructive dialogs focus Cancel first (safer default); others focus the confirm button; `initialFocus`
 * overrides both. The P01 D6 look: primary-colour head, a body that scrolls so the buttons always stay on
 * screen, the foot with Cancel then the action on the right; 480 px wide by default (`size="md"` 720 px for a
 * form body). It stays on AlertDialog (no close button in the head: Cancel is the way out).
 *
 * @example
 * <ConfirmDialog trigger={<Button variant="outline">Retire</Button>} title="Retire this profile?"
 *   description="Plans keep their history." confirmLabel="Retire profile" destructive
 *   onConfirm={() => retire.submit(input)} />
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, description, confirmLabel, cancelLabel = 'Cancel', destructive = false, trigger, children } = props;
  const [isOpen, setOpen] = useOpenState(props.open, props.onOpenChange);
  const { pending, confirm } = usePendingConfirm(props.onConfirm, () => setOpen(false));
  const confirmRef = useRef<HTMLButtonElement>(null);
  const busy = pending || Boolean(props.busy);
  const reasonId = useId();
  const disabledReason = props.confirmDisabled ? props.confirmDisabledReason : undefined;
  return (
    <AlertDialog open={isOpen} onOpenChange={(next) => !busy && setOpen(next)}>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent
        className={cn(DIALOG_FRAME_CLASS, sizeClass(props.size))}
        onOpenAutoFocus={(event) => {
          const target = props.initialFocus?.current ?? (destructive ? null : confirmRef.current);
          if (!target) return;
          event.preventDefault();
          target.focus();
        }}
        onEscapeKeyDown={(event) => busy && event.preventDefault()}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <ControlPlaceProvider place={null}>
          <ConfirmDialogHead title={title} subtitle={props.subtitle} />
          <div className={cn(DIALOG_BODY_CLASS, 'space-y-4')}>
            {description && (
              <AlertDialogDescription asChild>
                <div>{description}</div>
              </AlertDialogDescription>
            )}
            {children}
          </div>
          <div className={DIALOG_FOOT_CLASS}>
            <DisabledReason id={reasonId} reason={disabledReason} />
            <AlertDialogCancel asChild>
              <Button type="button" variant="secondary" disabled={busy}>
                {cancelLabel}
              </Button>
            </AlertDialogCancel>
            <Button
              ref={confirmRef}
              type="button"
              variant={destructive ? 'destructive' : 'default'}
              disabled={busy || props.confirmDisabled}
              aria-busy={busy || undefined}
              aria-describedby={disabledReason ? reasonId : undefined}
              onClick={() => void confirm()}
            >
              {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
              {confirmLabel}
            </Button>
          </div>
        </ControlPlaceProvider>
      </AlertDialogContent>
    </AlertDialog>
  );
}
