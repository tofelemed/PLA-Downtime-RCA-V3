import { useEventRcaEvidence } from '@/api/v2/queries/rca-cases';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { readStartRca, type StartRcaContext } from '../model/start-rca';
import { NEW_INVESTIGATION_REFUSED } from './new-investigation-button';
import { StartInvestigation } from './start-investigation';
import type { StartExit } from './start-outcome';
import { useEventCaseFacts } from './use-event-case-facts';
import type { StartMode } from './use-start-form';

const TITLE = 'Start investigation';
const REGISTER: StartExit = { to: '/rca', label: `Back to ${pageNameOf('/rca')}` };
const eventPath = (eventId: string) => `/events/${encodeURIComponent(eventId)}`;

/** A refusal keeps the page's title and its parent (QA L15); the parent link is the way out. */
function NoAccess({ eventId }: { eventId: string | null }) {
  const parent = eventId ? { to: eventPath(eventId), label: 'Event' } : { to: '/rca', label: pageNameOf('/rca') };
  return (
    <Page>
      <div className="space-y-4">
        <PageHeader parent={parent} title={TITLE} />
        <DataState state="no-permission" detail={NEW_INVESTIGATION_REFUSED} />
      </div>
    </Page>
  );
}

/** "RCA analysis › Start investigation" from the register, a Pareto reason or a bad actor. */
function StandaloneStart({ start }: { start: StartRcaContext }) {
  return (
    <Page>
      <div className="space-y-4">
        <PageHeader parent={{ to: '/rca', label: pageNameOf('/rca') }} title={TITLE} />
        <StartInvestigation start={start} event={null} initialMode="new" exit={REGISTER} />
      </div>
    </Page>
  );
}

/** "<event> › Start investigation": the event's evidence package and facts feed the title, step 1 and the prefill. */
function EventStart({ start, eventId, initialMode }: { start: StartRcaContext; eventId: string; initialMode: StartMode }) {
  const evidence = useEventRcaEvidence(eventId);
  const facts = useEventCaseFacts(evidence.data);
  const label = facts ? `${facts.kind} · ${facts.span}` : 'Event';
  const exit = { to: eventPath(eventId), label: 'Back to the event' };
  return (
    <Page width="wide">
      <div className="space-y-4">
        <PageHeader parent={{ to: exit.to, label }} title={TITLE} />
        <StartInvestigation start={start} event={{ id: eventId, evidence, facts }} initialMode={initialMode} exit={exit} />
      </div>
    </Page>
  );
}

/**
 * `/rca/new`, Start investigation (owner P03 D10): a step form. `?eventId=` (Event Hub, Recommended, loss lines with a
 * cause event) links the event to a new or an existing case with its evidence package, `&mode=existing` starts on
 * "Add to an existing investigation"; `?lossLineId=` also links that loss line; the Pareto and bad-actor actions prefill
 * `title`, `description` and `unitId`. A new case starts as Draft. RCA writers only.
 */
export function NewCasePage() {
  const tenantId = useV2TenantId();
  const { canWriteRca } = useCapabilities();
  const [params] = useLatestSearchParams();
  const start = readStartRca(params);
  const eventId = start.eventId ?? null;
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to open an investigation." />;
  if (!canWriteRca) return <NoAccess eventId={eventId} />;
  if (!eventId) return <StandaloneStart start={start} />;
  return <EventStart start={start} eventId={eventId} initialMode={params.get('mode') === 'existing' ? 'existing' : 'new'} />;
}
