import { useEffect, useState } from 'react';
import { useBranding, useResetBranding, useSaveBranding } from '@/api/v2/queries/administration-config';
import type { BrandingInput, BrandingView } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { BrandingFields } from './branding-fields';
import { brandingHelp } from './branding-help';

/** Text fields that may be saved empty on purpose (no subtitle, no initials): sent as "", never dropped. */
const CLEARABLE = new Set(['appSubtitle', 'logoInitials']);

/** The editable fields of the branding view. */
function inputOf(view: BrandingView): BrandingInput {
  return Object.fromEntries(Object.entries(view).filter(([key]) => key !== 'isStored' && key !== 'updatedAt')) as BrandingInput;
}

const bodyOf = (draft: BrandingInput) =>
  Object.fromEntries(Object.entries(draft).filter(([key, value]) => value !== undefined && (value !== '' || CLEARABLE.has(key)))) as BrandingInput;

const announce = () => window.dispatchEvent(new Event('brandingUpdated'));

/** Save changes (primary) at the foot, Reset to defaults (its destructive confirm) apart at the far end (ruling 13). */
function BrandingFoot({ draft, stored }: { draft: BrandingInput; stored: boolean }) {
  const save = useSaveBranding();
  const reset = useResetBranding();
  const feedback = useCommandFeedback();
  const submit = () => feedback(() => save.submit(bodyOf(draft)), 'Branding saved').then(announce).catch(() => undefined);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
      <Button onClick={() => void submit()} disabled={save.isPending || !draft.appName.trim()}>
        Save changes
      </Button>
      <ConfirmDialog
        trigger={
          <Button variant="outline" disabled={!stored}>
            Reset to defaults
          </Button>
        }
        title="Reset the branding?"
        description="The default name, logo and colors come back for every user."
        confirmLabel="Reset branding"
        destructive
        onConfirm={() => feedback(() => reset.submit(undefined), 'Branding reset').then(announce)}
      />
    </div>
  );
}

/** Application name, logo and colors for every plant (super administrators; page 62 ruling 13). */
export function BrandingSection() {
  const branding = useBranding();
  const [draft, setDraft] = useState<BrandingInput | null>(null);
  const saved = branding.data ? inputOf(branding.data) : null;
  useEffect(() => setDraft(branding.data ? inputOf(branding.data) : null), [branding.data]);
  useUnsavedChangesGuard(Boolean(draft && saved) && hasUnsavedChanges(draft, saved));
  if (!branding.data || !draft) return <DataState state={dataStateOf(branding)} error={branding.error} onRetry={() => void branding.refetch()} />;
  const set = (patch: Partial<BrandingInput>) => setDraft({ ...draft, ...patch });
  return (
    <Section framed title="Branding" help={brandingHelp()} attributes={{ 'data-testid': 'branding' }}>
      <BrandingFields draft={draft} set={set} />
      <BrandingFoot draft={draft} stored={branding.data.isStored} />
    </Section>
  );
}
