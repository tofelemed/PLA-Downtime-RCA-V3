import { useId, useState } from 'react';
import { useSaveBranding } from '@/api/v2/queries/administration-config';
import type { BrandingInput, BrandingView } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { StatusIcon } from '@/lib/icons';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { FrameFields, ImageFields, NameFields, type BrandingFieldsProps } from './branding-fields';
import { announceBranding, bodyOf, inputOf } from './branding-model';

export type BrandingPart = 'name' | 'images' | 'frame';

const PARTS: Readonly<Record<BrandingPart, { title: string; Fields: (props: BrandingFieldsProps) => JSX.Element }>> = {
  name: { title: 'Name', Fields: NameFields },
  images: { title: 'Logo and browser icon', Fields: ImageFields },
  frame: { title: 'Logo frame', Fields: FrameFields },
};

const NO_NAME = 'Enter the application name.';

export interface BrandingEditDialogProps {
  view: BrandingView;
  part: BrandingPart;
  onClose: () => void;
}

/**
 * Edit one branding card (owner 14 Dec 2026): that card's fields in a compact dialog. Save sends the whole branding as
 * before (`PUT /branding`, the other fields and the colors unchanged) and tells the shell to read it again.
 */
export function BrandingEditDialog({ view, part, onClose }: BrandingEditDialogProps) {
  const save = useSaveBranding();
  const feedback = useCommandFeedback();
  const [initial] = useState(() => inputOf(view));
  const [draft, setDraft] = useState<BrandingInput>(initial);
  const reasonId = useId();
  const busy = save.isPending;
  const blocked = draft.appName.trim() ? null : NO_NAME;
  useUnsavedChangesGuard(hasUnsavedChanges(draft, initial, [busy]));
  const submit = () =>
    feedback(() => save.submit(bodyOf(draft)), 'Branding saved')
      .then(() => {
        announceBranding();
        onClose();
      })
      .catch(() => undefined);
  const { title, Fields } = PARTS[part];
  const footer = (
    <>
      <DisabledReason id={reasonId} reason={blocked} />
      <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
        Cancel
      </Button>
      <Button type="button" onClick={() => void submit()} disabled={busy || Boolean(blocked)} aria-describedby={blocked ? reasonId : undefined} aria-busy={busy || undefined}>
        {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
        Save changes
      </Button>
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => !open && !busy && onClose()} size={part === 'frame' ? 'md' : 'sm'} title={title} subtitle="Branding" footer={footer} testId="branding-edit-dialog">
      <Fields draft={draft} set={(patch) => setDraft((current) => ({ ...current, ...patch }))} />
    </DialogShell>
  );
}
