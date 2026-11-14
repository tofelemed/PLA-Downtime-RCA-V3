import { Link } from 'react-router-dom';
import type { EventRelationView, EventRevisionView, ProductionEventHistoryView } from '@/api/v2/types/events';
import { plural } from '@/features/ux-kit/format/plural';
import { humanize } from '@/features/ux-kit/labels';
import { factLabel, factText, isEmptyFact, readingOrder, type FactResolvers } from '../model/fact-display';
import { useFactResolvers } from '../hooks/use-fact-resolvers';
import { usePlantFormat } from '../hooks/use-plant-format';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

/** A titled part inside a view card (page 30 ruling 25). */
const PART = 'text-xs font-semibold uppercase tracking-wider text-muted-foreground';

const RELATION_LABELS: Readonly<Record<string, { self: string; other: string }>> = {
  split_child_of: { self: 'Split part of', other: 'Was split into' },
  merged_from: { self: 'Merged from', other: 'Merged into' },
};

/** "Split part of" from the child's side, "Was split into" from the parent's side. */
function relationText(relation: EventRelationView, eventId: string): { text: string; otherId: string } {
  const labels = RELATION_LABELS[relation.relationType];
  const isFrom = relation.fromEventId === eventId;
  const otherId = isFrom ? relation.toEventId : relation.fromEventId;
  if (!labels) return { text: humanize(relation.relationType), otherId };
  return { text: isFrom ? labels.self : labels.other, otherId };
}

function Delivery({ revision, resolvers }: { revision: EventRevisionView; resolvers: FactResolvers }) {
  const { shortDateTime } = usePlantFormat();
  const all = Object.entries(revision.sourceFacts ?? {});
  const facts = readingOrder(all.filter(([, value]) => !isEmptyFact(value)));
  const empty = all.length - facts.length;
  return (
    <li className="space-y-1 rounded border p-2 text-xs">
      <div className="font-medium">
        Revision {revision.revision} · received {shortDateTime(revision.createdAt)}
      </div>
      <dl className="grid grid-cols-[10rem_1fr] gap-x-2 gap-y-0.5">
        {facts.map(([field, value]) => (
          <div key={field} className="contents">
            <dt className="text-muted-foreground">{factLabel(field)}</dt>
            <dd>{factText(field, value, resolvers)}</dd>
          </div>
        ))}
      </dl>
      {empty > 0 && (
        <p className="text-muted-foreground" data-testid="evidence-empty-count">
          {plural(empty, 'empty field', 'empty fields')} not shown (in the message below).
        </p>
      )}
      <details>
        <summary className="cursor-pointer text-muted-foreground">Show the message as received (for support)</summary>
        <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(revision.sourceFacts, null, 2)}</pre>
      </details>
    </li>
  );
}

/**
 * Evidence of the event as the API exposes it today (page 30 ruling 28): every source delivery (labelled facts, Start and
 * End first, times in the short plant form, UI review 30.14; the message as received stays raw behind a disclosure) and
 * the split / merge lineage with links to the related events.
 */
export function EvidencePanel({ history, eventId }: { history: ProductionEventHistoryView; eventId: string }) {
  const resolvers = useFactResolvers({ short: true });
  const { shortDateTime } = usePlantFormat();
  const deliveries = history.revisions.filter((revision) => revision.sourceFacts);
  return (
    <div className="space-y-4" data-testid="evidence-panel">
      <section aria-labelledby="evidence-deliveries" className="space-y-1">
        <h3 id="evidence-deliveries" className={PART}>Source deliveries</h3>
        {deliveries.length === 0 && <p className="text-xs text-muted-foreground">Entered manually — no source delivery.</p>}
        <ul className="space-y-2">
          {deliveries.map((revision) => (
            <Delivery key={revision.id} revision={revision} resolvers={resolvers} />
          ))}
        </ul>
      </section>
      <section aria-labelledby="evidence-lineage" className="space-y-1">
        <h3 id="evidence-lineage" className={PART}>Lineage</h3>
        {history.relations.length === 0 && <p className="text-xs text-muted-foreground">Not split or merged.</p>}
        <ul className="space-y-1">
          {history.relations.map((relation) => {
            const { text, otherId } = relationText(relation, eventId);
            return (
              <li key={relation.id} className="text-xs">
                {text} another event on {shortDateTime(relation.createdAt)} ·{' '}
                <Link className="font-medium text-primary hover:underline" to={`/events/${otherId}`}>
                  Open that event
                  <ExitGlyph />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
