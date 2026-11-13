import { useResolveReviewItem, type EventRef, type ResolveReviewInput } from '@/api/v2/queries/event-commands';
import type { EventReviewItemView, EventRevisionView } from '@/api/v2/types/events';
import { Button } from '@/components/ui/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DISMISS_ONLY_REVIEW_KIND_LABELS, humanize, labelOf, REVIEW_ITEM_STATE_LABELS } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { factLabel, factText, isEmptyFact } from '../model/fact-display';
import { conflictValues } from '../model/source-facts';
import { useFactResolvers } from '../hooks/use-fact-resolvers';
import { usePlantFormat } from '../hooks/use-plant-format';
import { CommandError } from './command-error';

export interface ReviewItemsListProps {
  event: EventRef;
  items: readonly EventReviewItemView[];
  /** the revision history already loaded: each conflict's two values are read from it (page 30 Ask 4) */
  revisions?: readonly EventRevisionView[];
}

type Decide = (item: EventReviewItemView, decision: ResolveReviewInput['decision']) => void;

/** "In use: MECH-GEARBOX · Gearbox failure · From the source: ELEC-TRIP · Electrical trip" (Ask 4). */
function ValuesLine({ item, revisions }: { item: EventReviewItemView; revisions: readonly EventRevisionView[] }) {
  const resolvers = useFactResolvers({ short: true });
  const values = conflictValues(item, revisions);
  if (!values || !item.field) return null;
  const field = item.field;
  const text = (value: unknown) => (isEmptyFact(value) ? 'Not recorded' : factText(field, value, resolvers));
  return (
    <p className="text-sm" data-testid="review-item-values">
      In use: {text(values.inUse)} · From the source: {text(values.source)}
    </p>
  );
}

/** The buttons read as the outcome they record (page 30 ruling 27). */
function Decisions({ item, decide, pending }: { item: EventReviewItemView; decide: Decide; pending: boolean }) {
  if (item.kind in DISMISS_ONLY_REVIEW_KIND_LABELS) {
    return (
      <Button size="sm" variant="outline" disabled={pending} onClick={() => decide(item, 'dismiss')}>
        Dismiss
      </Button>
    );
  }
  return (
    <>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => decide(item, 'keep_override')}>
        Keep the manual value
      </Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => decide(item, 'accept_source')}>
        Accept the source value
      </Button>
    </>
  );
}

function ItemRow({ item, revisions, decide, pending }: { item: EventReviewItemView; revisions: readonly EventRevisionView[]; decide: Decide; pending: boolean }) {
  const { canWriteEvents } = useCapabilities();
  const { shortDateTime } = usePlantFormat();
  const open = item.state === 'open';
  return (
    <li className="space-y-1.5 border-b pb-3 text-sm last:border-b-0 last:pb-0" data-testid="review-item">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{DISMISS_ONLY_REVIEW_KIND_LABELS[item.kind] ?? humanize(item.kind)}</span>
        {item.field && <span className="text-muted-foreground">{factLabel(item.field)}</span>}
        <StatusBadge tone={open ? 'warning' : 'neutral'} icon={open ? toneIcon('warning') : undefined}>
          {labelOf(REVIEW_ITEM_STATE_LABELS, item.state)}
        </StatusBadge>
      </div>
      {item.field && revisions.length > 0 && <ValuesLine item={item} revisions={revisions} />}
      <p className="text-xs text-muted-foreground">Raised {shortDateTime(item.createdAt)}</p>
      {open && canWriteEvents && (
        <div className="flex flex-wrap gap-2">
          <Decisions item={item} decide={decide} pending={pending} />
        </div>
      )}
    </li>
  );
}

/**
 * §5.3 decisions owed on the event (page 30 ruling 27): keep the manual value or accept the source value; declared-mode
 * checks and source re-codings are dismissed. Each item shows its two values (Ask 4) and its state.
 */
export function ReviewItemsList({ event, items, revisions = [] }: ReviewItemsListProps) {
  const resolve = useResolveReviewItem();
  const decide: Decide = (item, decision) => void resolve.submit({ item, event, decision }).catch(() => undefined);
  if (items.length === 0) return <p className="text-sm text-muted-foreground">No source conflicts.</p>;
  return (
    <div className="space-y-2" data-testid="review-items">
      <CommandError error={resolve.error} />
      <ul className="space-y-3">
        {items.map((item) => (
          <ItemRow key={item.id} item={item} revisions={revisions} decide={decide} pending={resolve.isPending} />
        ))}
      </ul>
    </div>
  );
}
