import { EntityManager } from 'typeorm';
import { ProductionEvent } from '../production-event.entity';
import { EventReviewItem } from './event-review-item.entity';
import { EventRevision } from './event-revision.entity';
import { SourceRecoding } from './source-recoding';

/** The reason a source delivery coded the event as: the resolved code (null when unresolved) and its raw token. */
export interface SourceCoding {
  reasonCodeId: string | null;
  reasonToken: string | null;
  /** gateway only (N1): the coding the delivery states, applied while the event's coding is the source's own */
  recoding?: SourceRecoding;
}

const KIND = 'source_reason_changed' as const;

/**
 * One open item per event and field: opened when the source disagrees with the event, resolved by the source itself
 * (`accepted_source`, no person) once a later revision agrees again.
 */
async function reviewSourceField(
  manager: EntityManager,
  input: {
    event: ProductionEvent;
    sourceRevision: EventRevision;
    field: 'reason' | 'impactFraction';
    agrees: boolean;
  },
): Promise<void> {
  const { event, field } = input;
  const items = manager.getRepository(EventReviewItem);
  const open = { eventId: event.id, kind: KIND, field, state: 'open' as const };
  if (input.agrees) {
    await items.update(open, {
      state: 'accepted_source',
      resolvedBy: null,
      resolvedAt: new Date(),
    });
    return;
  }
  if ((await items.count({ where: open })) > 0) return;
  await items.save(
    items.create({
      tenantId: input.sourceRevision.tenantId,
      eventId: event.id,
      kind: KIND,
      field,
      sourceRevisionId: input.sourceRevision.id,
      codingRevisionId: null,
      state: 'open',
      createdBy: null,
      updatedBy: null,
    }),
  );
}

/**
 * F2 / N1: a source revision never overwrites coding a person entered (it re-codes only coding the source itself
 * set, `source-recoding.ts`). When the source resolves a reason code other than the coded event's, one open
 * `source_reason_changed` item (field `reason`) makes the disagreement visible; a later revision resolving to the
 * event's own code resolves it. An uncoded event or an unresolved token raises nothing (the intake quarantines
 * unknown codes).
 */
export async function reviewSourceCoding(
  manager: EntityManager,
  event: ProductionEvent,
  sourceRevision: EventRevision,
  sourceCoding: SourceCoding | undefined,
): Promise<void> {
  const sourceCode = sourceCoding?.reasonCodeId;
  if (!sourceCode || !event.reasonCodeId) return;
  await reviewSourceField(manager, {
    event,
    sourceRevision,
    field: 'reason',
    agrees: sourceCode === event.reasonCodeId,
  });
}

/**
 * The measured capacity loss of a gateway stop (3.3b review ruling, under N1): a stated fraction other than the
 * event's (which a person kept) opens a `source_reason_changed` item on `impactFraction`; the same value again
 * resolves it. Nothing for a delivery that states none.
 */
export async function reviewSourceFraction(
  manager: EntityManager,
  event: ProductionEvent,
  sourceRevision: EventRevision,
  stated: number | undefined,
): Promise<void> {
  if (stated === undefined) return;
  const current =
    event.impactFraction === null || event.impactFraction === undefined
      ? null
      : Number(event.impactFraction);
  await reviewSourceField(manager, {
    event,
    sourceRevision,
    field: 'impactFraction',
    agrees: current === stated,
  });
}
