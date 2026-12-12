import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { EditorSheet } from '@/features/ux-kit/editor-sheet';
import { ActionIcon } from '@/lib/icons';
import { DerivedStopPreview } from './derived-stop-preview';

const NO_UNIT = 'Choose a unit first.';

/**
 * "Preview derived stops" in the Stop detection head (page 51 ruling 11): the derived-stop preview folds into the card
 * whose settings it tries; disabled on the whole plant with the reason beside it; the side panel has no title ⓘ
 * (its sentence is in the card help). It writes nothing.
 */
export function DerivedStopPreviewAction({ unitId, timezone }: { unitId: string; timezone: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <DisabledReason id="preview-no-unit" reason={unitId ? null : NO_UNIT} />
      <Button type="button" variant="outline" disabled={!unitId} aria-describedby={unitId ? undefined : 'preview-no-unit'} onClick={() => setOpen(true)} data-testid="preview-derived-stops">
        <ActionIcon.view className="h-4 w-4" aria-hidden="true" />
        Preview derived stops
      </Button>
      <EditorSheet open={open} onOpenChange={setOpen} title="Preview derived stops">
        <DerivedStopPreview unitId={unitId} timezone={timezone} />
      </EditorSheet>
    </span>
  );
}
