import { useState } from 'react';
import { useCreateRcaCase } from '@/api/v2/queries/rca-commands';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { hasUnsavedChanges } from '@/features/ux-kit/use-unsaved-changes-guard';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { useRcaFormat } from '../use-rca-format';
import { newCaseHelp } from '../model/new-case-help';
import { buildCreateBody, emptyCaseForm, type RcaCaseForm } from '../model/rca-form';
import { readStartRca, type StartRcaContext } from '../model/start-rca';
import { EventCaseSection } from './event-case-section';
import { NewCaseExitBand } from './new-case-exit-band';
import { NewCaseFields } from './new-case-form';
import { LossLineFollowUpError } from './loss-line-follow-up-error';
import { useLeaveTarget } from './use-leave-target';
import { useLossLineFollowUp } from './use-loss-line-follow-up';
import { TITLE_REQUIRED_REASON } from './use-new-case-guard';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/** C-1: the eyebrow of every RCA page, 18–28. */
const EYEBROW = 'Asset reliability';

const prefilledForm = (start: StartRcaContext): RcaCaseForm => ({
  ...emptyCaseForm(start.unitId ?? null),
  title: start.title ?? '',
  description: start.description ?? '',
});

const primaryWord = (running: boolean, lossLine: boolean) =>
  running ? 'Creating…' : lossLine ? 'Create investigation and link the loss line' : 'Create investigation';

/** A new investigation from the list or a "Start RCA" link: one framed card, its help, Cancel back to the opener (rulings 3, 5, 7). */
function StandaloneCase({ start }: { start: StartRcaContext }) {
  const create = useCreateRcaCase();
  const followUp = useLossLineFollowUp(start.lossLineId);
  const { timezone } = useRcaFormat();
  const [form, setForm] = useState<RcaCaseForm>(() => prefilledForm(start));
  const [initial] = useState(form);
  const running = create.isPending || followUp.isPending;
  const busy = running || followUp.unlinkedCaseId !== null;
  const leave = useLeaveTarget('/rca', hasUnsavedChanges(form, initial, [busy, create.isSuccess]));
  const missingTitle = form.title.trim() === '';
  const submit = async () => {
    const created = await create.submit(buildCreateBody(form, timezone)).catch(() => null);
    if (created) await followUp.finish(created.id);
  };
  return (
    <Section framed title="Investigation" help={newCaseHelp(start.lossLineId ? 'lossLine' : 'standalone')}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <NewCaseFields form={form} onChange={(patch) => setForm((current) => ({ ...current, ...patch }))} />
        {create.error ? <FriendlyErrorAlert error={create.error} /> : null}
        <LossLineFollowUpError error={followUp.error} caseId={followUp.unlinkedCaseId} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={missingTitle || busy} aria-describedby={missingTitle ? 'create-case-reason' : undefined} data-testid="create-case">
            {primaryWord(running, Boolean(start.lossLineId))}
          </Button>
          <Button type="button" variant="outline" onClick={() => void leave()}>
            Cancel
          </Button>
        </div>
        <DisabledReason id="create-case-reason" reason={missingTitle ? TITLE_REQUIRED_REASON : null} />
      </form>
    </Section>
  );
}

/** QA L15: the refusal keeps the page's heading and document title ("New investigation"); the band holds the way out (ruling 14). */
function NoAccess({ eventId }: { eventId: string | null }) {
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title="New investigation" breadcrumbs={false} />
      <NewCaseExitBand eventId={eventId} />
      <DataState state="no-permission" detail="Only reliability engineers and manager approvers open investigations." />
    </Page>
  );
}

/**
 * `/rca/new`: opens a case. `?eventId=` (Event Hub, loss lines with a cause event) links the event to an
 * existing case or a new one with its evidence package; `?lossLineId=` also links that loss line; the
 * Pareto and bad-actor actions prefill `title`, `description` and `unitId`. Starts as Draft. The header is the
 * eyebrow and the title only (page 20 ruling 1): the former descriptions are in the Investigation card's help.
 */
export function NewCasePage() {
  const tenantId = useV2TenantId();
  const { canWriteRca } = useCapabilities();
  const [params] = useLatestSearchParams();
  const start = readStartRca(params);
  const eventId = start.eventId ?? null;
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to open an investigation." />;
  if (!canWriteRca) return <NoAccess eventId={eventId} />;
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title={eventId ? 'Investigate an event' : 'New investigation'} breadcrumbs={false} />
      {eventId ? (
        <EventCaseSection eventId={eventId} initialMode={params.get('mode') === 'existing' ? 'existing' : 'new'} lossLineId={start.lossLineId} />
      ) : (
        <StandaloneCase start={start} />
      )}
    </Page>
  );
}
