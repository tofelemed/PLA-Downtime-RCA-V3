import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { SEPARATION_OF_DUTIES_HINT, type ApprovalAccess } from '@/features/auth/approval-gate';

export interface ApproveButtonProps extends ComponentProps<typeof Button> {
  access: ApprovalAccess;
  /**
   * opt-in (page 38 ruling 12): the id of the reason the caller shows beside the button (`DisabledReason`); for the
   * author the disabled button is described by it instead of a tooltip. Without it the tooltip stays.
   */
  reasonId?: string;
}

/**
 * An approve control by `approvalAccess`: not rendered when the role can never approve; disabled with the
 * separation-of-duties tooltip (or the caller's visible reason) for the author; a plain button otherwise. The server
 * still decides.
 */
export function ApproveButton({ access, disabled, reasonId, ...props }: ApproveButtonProps) {
  if (access === 'hidden') return null;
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
