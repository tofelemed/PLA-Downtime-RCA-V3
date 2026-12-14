import { useRcaCases } from '@/api/v2/queries/rca-cases';
import type { EventEvidencePackageView } from '@/api/v2/types/rca';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Skeleton } from '@/components/ui/skeleton';
import { DataTable } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import type { EventCaseFacts } from '../model/event-case-prefill';
import { caseStatusTone, statusLabel } from '../model/rca-labels';
import { EvidenceCard, type EvidenceCardProps } from './evidence-card';
import { SimilarCard } from './similar-card';
import type { StartFormState, StartMode } from './use-start-form';

/** "2 h 45 min", "Ongoing" while the event is open, or "Duration not recorded". */
function Duration({ event }: { event: EventEvidencePackageView['event'] }) {
  if (event.durationSeconds !== null && event.durationSeconds !== undefined) return <DurationText seconds={event.durationSeconds} />;
  return <>{event.end ? 'Duration not recorded' : 'Ongoing'}</>;
}

/** The event being investigated as one row of labels (owner P03 §10 item 2): kind and time, unit, asset, duration. */
function EventLabels({ evidence, facts }: { evidence: EvidenceCardProps['evidence']; facts: EventCaseFacts | null }) {
  const event = evidence.data?.event;
  if (evidence.isError) return <StatusBadge tone="neutral">Event not available</StatusBadge>;
  if (!event || !facts) return <Skeleton role="status" aria-label="Loading the event" className="h-6 w-80 max-w-full" />;
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="event-labels">
      <StatusBadge tone="neutral" data-testid="event-header-time">{`${facts.kind} · ${facts.span}`}</StatusBadge>
      <StatusBadge tone="neutral">{facts.unitName}</StatusBadge>
      <StatusBadge tone="neutral">{facts.assetName ?? 'No asset recorded'}</StatusBadge>
      <StatusBadge tone="neutral"><Duration event={event} /></StatusBadge>
    </div>
  );
}

/**
 * Open investigations of the event's reason (owner P03 D4: the "Pelletizer knife wear" case next to its recommendations):
 * a row chooses it, so step 2 finds it ticked. Only for a coded event; nothing when none is open.
 */
function OpenSameReason({ reasonCodeId, state }: { reasonCodeId: string; state: StartFormState }) {
  const cases = useRcaCases({ reasonCodeId, open: true });
  if (cases.items.length === 0) return null;
  const choose = (id: string) => {
    state.setMode('existing');
    state.select(id);
  };
  return (
    <Section framed title="Open on the same reason" headingLevel={3}>
      <DataTable
        caption="Open investigations on the same reason"
        columns={[
          { id: 'title', header: 'Investigation', cell: (row) => row.title },
          { id: 'status', header: 'Status', cell: (row) => <StatusBadge tone={caseStatusTone(row.status)}>{statusLabel(row.status)}</StatusBadge>, nowrap: true },
        ]}
        rows={cases.items}
        getRowKey={(row) => row.id}
        pager="none"
        onRowClick={(row) => choose(row.id)}
        rowLabel={(row) => `Add the event to ${row.title}`}
      />
    </Section>
  );
}

/** New or existing: the radios (the existing labels and ids). */
function ModeChoice({ mode, onChange }: { mode: StartMode; onChange: (mode: StartMode) => void }) {
  return (
    <RadioGroup value={mode} onValueChange={(value) => onChange(value === 'existing' ? 'existing' : 'new')} className="flex flex-wrap gap-x-5 gap-y-2" aria-label="New or existing">
      <div className="flex items-center gap-2">
        <RadioGroupItem id="mode-new" value="new" />
        <Label htmlFor="mode-new">Open a new investigation</Label>
      </div>
      <div className="flex items-center gap-2">
        <RadioGroupItem id="mode-existing" value="existing" />
        <Label htmlFor="mode-existing">Add to an existing investigation</Label>
      </div>
    </RadioGroup>
  );
}

export interface StartingPointStepProps {
  eventId: string;
  evidence: EvidenceCardProps['evidence'];
  facts: EventCaseFacts | null;
  state: StartFormState;
}

/**
 * Step 1 of Start investigation from an event (owner P03 D10): the event as labels, its frozen evidence package, the open
 * investigations of its reason and similar past ones, then the choice New / Add to existing.
 */
export function StartingPointStep({ eventId, evidence, facts, state }: StartingPointStepProps) {
  const reasonCodeId = evidence.data?.causeCodes.reasonCode?.id ?? null;
  return (
    <div className="space-y-4">
      <EventLabels evidence={evidence} facts={facts} />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <EvidenceCard evidence={evidence} />
        <div className="min-w-0 space-y-4">
          {reasonCodeId && <OpenSameReason reasonCodeId={reasonCodeId} state={state} />}
          <SimilarCard eventId={eventId} />
        </div>
      </div>
      <ModeChoice mode={state.mode} onChange={state.setMode} />
    </div>
  );
}
