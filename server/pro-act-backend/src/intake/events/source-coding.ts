import { EventClassification } from '../../domain/events/event-classification';
import { ReasonWeight } from '../../domain/events/reason-weights';
import {
  EventFacts,
  FactValue,
} from '../../production-event/revisions/event-facts';
import { SourceCoding } from '../../production-event/revisions/source-coding-review';
import { SourceRecoding } from '../../production-event/revisions/source-recoding';

/** Text of a delivered code value: a string, or the Name of a digital state. */
export function codeTokenOf(value: FactValue | undefined): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (typeof value === 'number') return String(value);
  if (value && !Array.isArray(value) && typeof value === 'object') {
    const name = (value as Record<string, unknown>).name;
    return typeof name === 'string' && name.trim() ? name.trim() : null;
  }
  return null;
}

/**
 * The reason a delivery coded its event as (F2): the code id the resolver matched (null when unresolved)
 * and the raw token. Handed to a source revision beside the facts, never inside them.
 */
export function sourceCodingOf(
  dto: Readonly<Record<string, unknown>>,
  reason: FactValue | undefined,
): SourceCoding {
  return {
    reasonCodeId:
      typeof dto.reasonCodeId === 'string' ? dto.reasonCodeId : null,
    reasonToken: codeTokenOf(reason),
  };
}

/**
 * True when the schedule class of a delivery is a real statement: the message stated `schedule_class`, or the
 * resolved reason's code default supplied it. The create-time fallback (`unknown`) is never a statement.
 */
function scheduleClassStated(
  dto: Readonly<Record<string, unknown>>,
  facts: EventFacts,
): boolean {
  if (typeof facts.statedScheduleClass === 'string') return true;
  const basis = dto.classificationBasis as Record<string, unknown> | null;
  return Boolean(basis?.scheduleClass);
}

/**
 * The coding a gateway delivery states (owner decision N1), from its event fields after the reason's code defaults:
 * the resolved reason and complete split, the schedule class and the capacity loss when the delivery states them.
 */
export function sourceRecodingOf(
  dto: Readonly<Record<string, unknown>>,
  facts: EventFacts,
): SourceRecoding {
  const classification = dto.classification as
    | Partial<EventClassification>
    | undefined;
  const recoding: SourceRecoding = {
    reasonCodeId:
      typeof dto.reasonCodeId === 'string' ? dto.reasonCodeId : null,
    reasonWeights: Array.isArray(dto.reasonWeights)
      ? (dto.reasonWeights as ReasonWeight[])
      : null,
  };
  if (
    classification?.scheduleClass !== undefined &&
    scheduleClassStated(dto, facts)
  ) {
    recoding.scheduleClass = classification.scheduleClass;
  }
  if (typeof dto.impactFraction === 'number') {
    recoding.impactFraction = dto.impactFraction;
  }
  return recoding;
}
