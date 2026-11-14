import { useState, type FormEvent } from 'react';
import { useCreateSite, useRenameSite } from '@/api/v2/queries/sites';
import { V2ApiError } from '@/api/v2/errors';
import type { SiteV2View } from '@/api/v2/types/sites';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { focusFirstFieldOf } from '@/features/ux-kit/focus-first-field';
import { TextField } from '@/features/master-data/components/text-field';
import { StatusIcon } from '@/lib/icons';
import { FormField } from '../shared/form-field';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { ZoneDatalist } from './hierarchy-fields';
import { siteCreateOf, validateSite, type SiteDraft, type SiteErrors } from './site-form-model';

export interface SiteDialogProps {
  /** the site to rename, or null to add one */
  site: SiteV2View | null;
  plantName: string;
  onClose: () => void;
}

const DUPLICATE = 'A site with this name already exists in this plant.';
const ZONES_ID = 'site-timezone-zones';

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

interface AddFieldsProps {
  draft: SiteDraft;
  errors: SiteErrors;
  busy: boolean;
  set: (patch: Partial<SiteDraft>) => void;
}

/** Time zone (free text with the zone list as suggestions) and day start (HH:MM, blank = the plant's), ruling 8. */
function AddFields({ draft, errors, busy, set }: AddFieldsProps) {
  return (
    <>
      <div>
        <FormField htmlFor="site-timezone" label="Time zone" hint="IANA zone, e.g. Asia/Tehran.">
          <Input id="site-timezone" list={ZONES_ID} value={draft.timezone} placeholder="e.g. Asia/Tehran" disabled={busy} onChange={(event) => set({ timezone: event.target.value })} />
        </FormField>
        <ZoneDatalist id={ZONES_ID} />
      </div>
      <TextField id="site-day-start" label="Day start" value={draft.operationalDayStart} onChange={(operationalDayStart) => set({ operationalDayStart })} error={errors.operationalDayStart} placeholder="HH:MM" hint="When the production day starts (HH:MM), e.g. 06:00." disabled={busy} maxLength={5} />
    </>
  );
}

/**
 * Add a site to the selected plant (name, optional time zone and day start) or rename one (page 44 ruling 8): one muted
 * line under the title, 40 px fields, "Adding…" / "Renaming…" while the request runs.
 */
export function SiteDialog({ site, plantName, onClose }: SiteDialogProps) {
  const [draft, setDraft] = useState<SiteDraft>({ name: site?.name ?? '', timezone: '', operationalDayStart: '' });
  const { save, errors, busy } = useSiteSave(site, onClose);
  const set = (patch: Partial<SiteDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save(draft);
  };
  const primary = primaryLabel(site !== null, busy);
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[420px]" onOpenAutoFocus={focusFirstFieldOf}>
        <DialogHeader>
          <DialogTitle>{site ? `Rename ${site.name}` : `Add site to ${plantName}`}</DialogTitle>
          <DialogDescription>{site ? 'Units on this site keep it; only the name changes.' : 'Leave time zone and day start empty to use the plant’s.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate aria-label={site ? 'Rename site' : 'Add site'}>
          <TextField id="site-name" label="Name" value={draft.name} onChange={(name) => set({ name })} error={errors.name} required maxLength={255} disabled={busy} />
          {!site && <AddFields draft={draft} errors={errors} busy={busy} set={set} />}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy} aria-busy={busy || undefined}>
              {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
              {primary}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
