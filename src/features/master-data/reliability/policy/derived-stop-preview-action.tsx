import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { DerivedStopPreview } from './derived-stop-preview';

const NO_UNIT = 'Choose a unit first.';
/** The dialog's object line: what the preview does (it writes nothing). */
const PREVIEW_LINE = 'The settings in force on stored state samples, at most 7 days; nothing is written';

/**
 * "Preview" in the Stop detection head (page 51 ruling 11; owner 14 Dec 2026: small and grey, before "Propose"): the
 * derived-stop preview opens in a dialog; closed on the whole plant with the reason on hover.
 */
export function DerivedStopPreviewAction({ unitId, timezone }: { unitId: string; timezone: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <DisabledReason id="preview-no-unit" reason={unitId ? null : NO_UNIT} />
      <Button type="button" size="sm" variant="secondary" disabled={!unitId} aria-describedby={unitId ? undefined : 'preview-no-unit'} onClick={() => setOpen(true)} data-testid="preview-derived-stops">
        Preview derived stops
      </Button>
      {open && (
        <DialogShell open onOpenChange={setOpen} size="lg" title="Preview derived stops" subtitle={PREVIEW_LINE} testId="derived-stop-preview-dialog">
          <DerivedStopPreview unitId={unitId} timezone={timezone} />
        </DialogShell>
      )}
    </>
  );
}
