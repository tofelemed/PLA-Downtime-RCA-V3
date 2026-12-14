import { useId } from 'react';
import { useBranding, useResetBranding } from '@/api/v2/queries/administration-config';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { announceBranding } from './branding-model';

const NOTHING_STORED = 'The default branding is in use.';

/**
 * "Reset to defaults" (grey) top right in the Admin panel header on the Branding tab (owner 14 Dec 2026): the same
 * `DELETE /branding` behind its destructive confirm; closed, with the reason on hover, while no branding is stored.
 */
export function BrandingReset() {
  const branding = useBranding();
  const reset = useResetBranding();
  const feedback = useCommandFeedback();
  const reasonId = useId();
  if (!branding.data) return null;
  const stored = branding.data.isStored;
  return (
    <>
      <ConfirmDialog
        trigger={
          <Button variant="secondary" disabled={!stored} aria-describedby={stored ? undefined : reasonId}>
            Reset to defaults
          </Button>
        }
        title="Reset the branding?"
        description="The default name, logo and colors come back for every user."
        confirmLabel="Reset branding"
        destructive
        onConfirm={() => feedback(() => reset.submit(undefined), 'Branding reset').then(announceBranding)}
      />
      <DisabledReason id={reasonId} reason={stored ? null : NOTHING_STORED} />
    </>
  );
}
