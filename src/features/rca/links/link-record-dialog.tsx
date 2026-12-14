import { useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { AddLinkForm } from './add-link-form';

export interface LinkRecordDialogProps {
  rcaId: string;
  /** the investigation's title, under the dialog's */
  caseTitle: string;
  /** why no record can be linked now (a closed investigation); null when it can */
  blockedReason: string | null;
}

/**
 * "Link a record…" (P03 §8 item 22): the add-link finder in a dialog instead of an always-open card — the record type,
 * the server search (unit, reason, window, text) with "Link" per row, work orders by number, a reference under
 * "Advanced". Each pick links at once, as before; the dialog stays open for the next one.
 */
export function LinkRecordDialog({ rcaId, caseTitle, blockedReason }: LinkRecordDialogProps) {
  const [open, setOpen] = useState(false);
  const reasonId = useId();
  const trigger = (
    <Button type="button" size="sm" variant="secondary" disabled={blockedReason !== null} aria-describedby={blockedReason ? reasonId : undefined} onClick={() => setOpen(true)} data-testid="link-record">
      Link a record…
    </Button>
  );
  return (
    <>
      <DisabledReason id={reasonId} reason={blockedReason} />
      {trigger}
      <DialogShell
        open={open}
        onOpenChange={setOpen}
        size="lg"
        title="Link a record"
        subtitle={caseTitle}
        footer={
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            Done
          </Button>
        }
        testId="link-record-dialog"
      >
        <AddLinkForm rcaId={rcaId} />
      </DialogShell>
    </>
  );
}
