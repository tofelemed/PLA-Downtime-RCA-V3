import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { SEPARATION_OF_DUTIES_HINT, type ApprovalAccess } from '@/features/auth/approval-gate';
import { ConfirmDialog, type ConfirmDialogProps } from './confirm-dialog';

/** The confirmation an approval asks for first (pages 48, 51, 53, 55): what approving does, then the verb. */
export interface ApproveConfirmation {
  /** e.g. "Approve rate version 3?" */
  title: string;
  /** what approving does, e.g. "New plans and calculations from its start use this version." */
  description?: ReactNode;
  /** the verb of the confirm button, e.g. "Approve rate version" */
  confirmLabel: string;
  /** a returned promise keeps the dialog open and busy; it closes on resolve and stays open on reject (the refusal inside) */
  onConfirm: () => void | Promise<unknown>;
  /** inside the dialog, under the description: a choice that goes with the approval and any refusal */
  body?: ReactNode;
  onOpenChange?: (open: boolean) => void;
  size?: ConfirmDialogProps['size'];
}

export interface ApproveButtonProps extends ComponentProps<typeof Button> {
  access: ApprovalAccess;
  /**
   * opt-in (page 38 ruling 12): the id of the reason the caller shows beside the button (`DisabledReason`); for the
   * author the disabled button is described by it instead of a tooltip. Without it the tooltip stays.
   */
  reasonId?: string;
  /**
   * opt-in (pages 48, 51, 53, 55): the button opens this confirmation and only its confirm button approves; label the
   * button "Approve…". Without it the button acts on click, as before.
   */
  confirm?: ApproveConfirmation;
}

/**
 * An approve control by `approvalAccess`: not rendered when the role can never approve; disabled with the
 * separation-of-duties tooltip (or the caller's visible reason) for the author; a plain button otherwise, or the
 * trigger of a confirmation with `confirm`. The server still decides.
 */
export function ApproveButton({ access, disabled, reasonId, confirm, ...props }: ApproveButtonProps) {
  if (access === 'hidden') return null;
  if (access === 'allowed' && confirm) {
    // the trigger only opens the confirmation: a click handler here would approve before the confirm (finance V7)
    const { onClick: _onClick, ...triggerProps } = props;
    return (
      <ConfirmDialog
        trigger={<Button disabled={disabled} {...triggerProps} />}
        title={confirm.title}
        description={confirm.description}
        confirmLabel={confirm.confirmLabel}
        onConfirm={confirm.onConfirm}
        onOpenChange={confirm.onOpenChange}
        size={confirm.size}
      >
        {confirm.body}
      </ConfirmDialog>
    );
  }
  if (access === 'allowed') return <Button disabled={disabled} {...props} />;
  if (reasonId) return <Button {...props} disabled aria-describedby={reasonId} data-sod="true" />;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="inline-flex" data-testid="sod-disabled" title={SEPARATION_OF_DUTIES_HINT}>
            <Button {...props} disabled aria-disabled data-sod="true" />
          </span>
        </TooltipTrigger>
        <TooltipContent>{SEPARATION_OF_DUTIES_HINT}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
