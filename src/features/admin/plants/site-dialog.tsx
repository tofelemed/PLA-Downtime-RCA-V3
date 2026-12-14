import { useId, useState, type FormEvent } from 'react';
import { useCreateSite, useRenameSite } from '@/api/v2/queries/sites';
import { V2ApiError } from '@/api/v2/errors';
import type { SiteV2View } from '@/api/v2/types/sites';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ReadOnlyField } from '@/features/master-data/components/read-only-field';
import { TextField } from '@/features/master-data/components/text-field';
import { StatusIcon } from '@/lib/icons';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { siteCreateOf, validateSite, type SiteDraft, type SiteErrors } from './site-form-model';

export interface SiteDialogProps {
  /** the site to rename, or null to add one */
  site: SiteV2View | null;
  plantName: string;
  onClose: () => void;
}

const DUPLICATE = 'A site with this name already exists in this plant.';

function useSiteSave(site: SiteV2View | null, onClose: () => void) {
  const create = useCreateSite();
  const rename = useRenameSite();
  const feedback = useCommandFeedback();
  const [errors, setErrors] = useState<SiteErrors>({});
  const save = async (draft: SiteDraft) => {
    const found = validateSite(draft);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      if (site) await feedback(() => rename.submit({ id: site.id, body: { name: draft.name.trim() } }), 'Site renamed');
      else await feedback(() => create.submit(siteCreateOf(draft)), 'Site added');
      onClose();
    } catch (error) {
      if (error instanceof V2ApiError && error.status === 409) setErrors({ name: DUPLICATE });
    }
  };
  return { save, errors, busy: create.isPending || rename.isPending };
}

/** "Add site" / "Rename site", and "Adding…" / "Renaming…" while the request runs. */
function primaryLabel(renaming: boolean, busy: boolean): string {
  if (renaming) return busy ? 'Renaming…' : 'Rename site';
  return busy ? 'Adding…' : 'Add site';
}

/** The plant's time zone, shown read-only: every site uses it (Task 1.4, T13); "Not set" when the plant has none. */
function PlantZoneField() {
  const zone = usePlantTimezone();
  const shown = zone.source === 'utc-fallback' ? '' : zone.timezone;
  return <ReadOnlyField label="Time zone" value={zone.loading ? 'Loading…' : shown} />;
}

interface SiteFormProps {
  formId: string;
  site: SiteV2View | null;
  draft: SiteDraft;
  set: (patch: Partial<SiteDraft>) => void;
  save: { errors: SiteErrors; busy: boolean; submit: (event: FormEvent) => void };
}

function SiteForm({ formId, site, draft, set, save }: SiteFormProps) {
  return (
    <form id={formId} onSubmit={save.submit} className="space-y-4" noValidate aria-label={site ? 'Rename site' : 'Add site'}>
      <TextField id="site-name" label="Name" value={draft.name} onChange={(name) => set({ name })} error={save.errors.name} required maxLength={255} disabled={save.busy} />
      {!site && <PlantZoneField />}
    </form>
  );
}

/**
 * Add a site to the selected plant (its name; the plant's time zone shown read-only; the production day start is the
 * plant calendar's, Task 1.5) or rename one: the shared dialog shell (P01 D6), no description line (owner 14 Dec 2026),
 * "Adding…" / "Renaming…" while the request runs.
 */
export function SiteDialog({ site, plantName, onClose }: SiteDialogProps) {
  const formId = useId();
  const [draft, setDraft] = useState<SiteDraft>({ name: site?.name ?? '' });
  const { save, errors, busy } = useSiteSave(site, onClose);
  const set = (patch: Partial<SiteDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save(draft);
  };
  const footer = (
    <>
      <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
      <Button type="submit" form={formId} disabled={busy} aria-busy={busy || undefined}>
        {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
        {primaryLabel(site !== null, busy)}
      </Button>
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => !open && !busy && onClose()} title={site ? `Rename ${site.name}` : `Add site to ${plantName}`} footer={footer} testId="site-dialog">
      <SiteForm formId={formId} site={site} draft={draft} set={set} save={{ errors, busy, submit }} />
    </DialogShell>
  );
}
