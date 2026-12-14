import type { EventEvidencePackageView } from '@/api/v2/types/rca';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/features/ux-kit/controls/input';
import { FormField } from '@/features/ux-kit/form-field';
import { CaseSearch } from '../link-dialog/case-search';
import type { StartFormState } from './use-start-form';

/** The optional link note of an event start (the link's `reason`), in the same words as before. */
function LinkNoteField({ state }: { state: StartFormState }) {
  return (
    <FormField id="link-reason" label="Why this link" className="sm:col-span-2">
      <Textarea id="link-reason" value={state.reason} maxLength={2000} onChange={(e) => state.note(e.target.value)} />
    </FormField>
  );
}

/**
 * Step Problem (owner P03 D10): the title (required) and the problem statement; from an event, also the link note. The
 * ids, placeholders and limits are the former form's.
 */
export function ProblemStep({ state, withLinkNote }: { state: StartFormState; withLinkNote: boolean }) {
  const { form, edit } = state;
  return (
    <div className="grid gap-3 sm:grid-cols-2" data-testid="new-case-fields">
      <FormField id="case-title" label="Title" required className="sm:col-span-2">
        <Input id="case-title" value={form.title} maxLength={255} required placeholder="Brief description of the issue" onChange={(e) => edit({ title: e.target.value })} />
      </FormField>
      <FormField id="case-description" label="Problem statement" className="sm:col-span-2">
        <Textarea id="case-description" value={form.description} placeholder="What happened, where and when" onChange={(e) => edit({ description: e.target.value })} />
      </FormField>
      {withLinkNote && <LinkNoteField state={state} />}
    </div>
  );
}

/** Step Link note of "Add to an existing investigation". */
export function LinkNoteStep({ state }: { state: StartFormState }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <LinkNoteField state={state} />
    </div>
  );
}

/**
 * Step Find of "Add to an existing investigation": the server search by asset, reason, ±7 days and title (owner P03 D4:
 * "Same reason" ticked when the event is coded, open investigations first).
 */
export function FindStep({ state, evidence }: { state: StartFormState; evidence: EventEvidencePackageView | undefined }) {
  const event = evidence?.event;
  if (!event) return null;
  const context = { assetId: event.assetId, reasonCodeId: evidence.causeCodes.reasonCode?.id ?? null, from: event.start, to: event.end ?? event.start };
  return (
    <div data-testid="link-rca-form">
      <CaseSearch context={context} selectedId={state.selected} onSelect={state.select} />
    </div>
  );
}
