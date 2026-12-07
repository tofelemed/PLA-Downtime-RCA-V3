import { EntityManager, IsNull, Not } from 'typeorm';
import { verificationReset } from '../../domain/events/coding-verification';
import { ReasonWeight } from '../../domain/events/reason-weights';
import { ScheduleClass } from '../../domain/events/event-classification';
import { prepareUpdate } from '../event-write-model';
import { ProductionEvent } from '../production-event.entity';
import { EventCoding } from './event-coding.entity';
import { normalizeValue, sameFact } from './event-facts';
import { CONNECTOR_ACTOR } from './revision-actor';
import { appendCoding, writeEvent } from './revision-store';
import { valuesOf } from './user-change';

/**
 * The coding a gateway delivery states for its event (owner decision N1): the reason it resolved (null when it
 * resolved none — never an uncoding), its complete split, the schedule class after the reason's code default and the
 * measured capacity loss. `undefined` = not stated by this delivery.
 */
export interface SourceRecoding {
  reasonCodeId: string | null;
  reasonWeights: ReasonWeight[] | null;
  scheduleClass?: ScheduleClass;
  impactFraction?: number;
}

/** The coding columns a re-code writes and the fields whose value changes. */
export interface RecodingPlan {
  fields: string[];
  patch: Partial<ProductionEvent>;
}

/**
 * True while the event's coding is the source's own (N1): no person coded, edited, split or verified it — no coding
 * revision authored by a person, no override of a source field, no supervisor verification or maintenance
 * validation, and not replaced by a split or merge.
 */
export function isSourceOwnedCoding(
  event: ProductionEvent,
  personCoded: boolean,
): boolean {
  return (
    !personCoded &&
    !event.verifiedAt &&
    !event.validatedAt &&
    event.physicalState !== 'superseded' &&
    Object.keys(event.userOverrides ?? {}).length === 0
  );
}

/** A retracted event or one a split or merge replaced is lineage: the source never codes it. */
const FROZEN_STATES: ReadonlySet<string> = new Set(['retracted', 'superseded']);

const numberOrNull = (value: unknown): number | null =>
  value === null || value === undefined ? null : Number(value);

/** Two splits as the revision layer compares them (canonical JSON, weights as stored text). */
const sameWeights = (
  a: readonly ReasonWeight[] | null,
  b: readonly ReasonWeight[] | null,
): boolean =>
  sameFact(
    normalizeValue('reasonWeights', a) ?? null,
    normalizeValue('reasonWeights', b) ?? null,
  );

/** A stop nobody has coded (06 §3.2): uncoded, and not put under investigation by a person. */
const nobodyCoded = (event: ProductionEvent): boolean =>
  event.codingState === 'uncoded' &&
  !event.reasonCodeId &&
  !event.investigationPending;

/** The reason fields of the re-code, when the delivery resolved a reason the event may take. */
function reasonPlan(
  event: ProductionEvent,
  recoding: SourceRecoding,
  owned: boolean,
): RecodingPlan {
  if (!recoding.reasonCodeId || !(owned || nobodyCoded(event))) {
    return { fields: [], patch: {} };
  }
  const fields: string[] = [];
  if (recoding.reasonCodeId !== (event.reasonCodeId ?? null)) {
    fields.push('reasonCodeId');
  }
  const weights = recoding.reasonWeights ?? null;
  if (!sameWeights(weights, event.reasonWeights ?? null)) {
    fields.push('reasonWeights');
  }
  if (fields.length === 0) return { fields, patch: {} };
  return {
    fields,
    patch: { reasonCodeId: recoding.reasonCodeId, reasonWeights: weights },
  };
}

/**
 * What a source re-code changes (N1): the reason and split of an event the source owns or nobody has coded; the
 * schedule class (unless a person overrode it) and the capacity loss of an event the source owns. Coding a person
 * entered is never in the plan.
 */
export function recodingPlanOf(
  event: ProductionEvent,
  recoding: SourceRecoding,
  owned: boolean,
): RecodingPlan {
  if (FROZEN_STATES.has(event.physicalState)) return { fields: [], patch: {} };
  const plan = reasonPlan(event, recoding, owned);
  if (!owned) return plan;
  const { scheduleClass, impactFraction } = recoding;
  if (
    scheduleClass !== undefined &&
    scheduleClass !== event.scheduleClass &&
    event.userOverrides?.scheduleClass === undefined
  ) {
    plan.fields.push('scheduleClass');
    plan.patch.scheduleClass = scheduleClass;
  }
  if (
    impactFraction !== undefined &&
    impactFraction !== numberOrNull(event.impactFraction)
  ) {
    plan.fields.push('impactFraction');
    plan.patch.impactFraction = impactFraction;
  }
  return plan;
}

/** True when a person authored any coding revision of the event (the one look-up N1 needs). */
async function personCoded(
  manager: EntityManager,
  eventId: string,
): Promise<boolean> {
  const row = await manager.getRepository(EventCoding).findOne({
    where: { eventId, authorId: Not(IsNull()) },
    select: { id: true },
  });
  return row !== null;
}

/**
 * Applies a delivery's coding inside its source revision (event row locked; owner decision N1, 06 §3.2): the same
 * coding history as a person's coding (`event_coding` revision, coding state from the write model) written as the
 * connector — no user override, no review item — tagged with the source revision. Verification is cleared only when
 * the coding actually changes. Returns the event as stored after the re-code (unchanged when nothing applies).
 */
export async function applySourceRecodingIn(
  manager: EntityManager,
  event: ProductionEvent,
  input: { recoding: SourceRecoding | undefined; sourceRevision: number },
): Promise<ProductionEvent> {
  if (!input.recoding) return event;
  const owned = isSourceOwnedCoding(
    event,
    await personCoded(manager, event.id),
  );
  const plan = recodingPlanOf(event, input.recoding, owned);
  if (plan.fields.length === 0) return event;
  const derived = prepareUpdate(event, {
    reasonCodeId: plan.patch.reasonCodeId,
    classification: plan.patch.scheduleClass
      ? { scheduleClass: plan.patch.scheduleClass }
      : undefined,
  });
  const updated = await writeEvent(manager, event.id, {
    ...plan.patch,
    ...derived,
    ...verificationReset(plan.fields),
    currentCodingRevision: event.currentCodingRevision + 1,
  } as Partial<ProductionEvent>);
  await appendCoding(manager, updated, {
    revision: updated.currentCodingRevision,
    actor: CONNECTOR_ACTOR,
    ...valuesOf(event, updated, plan.fields),
    reason: `source revision ${input.sourceRevision}`,
    overridesSourceRevision: null,
  });
  return updated;
}
