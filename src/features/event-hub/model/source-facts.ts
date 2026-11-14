import type { EventCodingView, EventReviewItemView, EventRevisionView, ProductionEventView } from '@/api/v2/types/events';

/** Latest effective facts and the latest facts a source delivered (ING06), side by side. */
export function latestFacts(revisions: readonly EventRevisionView[]) {
  const ordered = [...revisions].sort((a, b) => b.revision - a.revision);
  const effective = ordered[0]?.effectiveFacts ?? {};
  const source = ordered.find((revision) => revision.sourceFacts)?.sourceFacts ?? null;
  return { effective, source };
}

/**
 * The user revision that last changed `field`'s effective value (newest first), so an override can say who
 * made it; null when no user revision changed it (e.g. a revision log older than the override).
 */
export function lastUserChangeOf(revisions: readonly EventRevisionView[], field: string): EventRevisionView | null {
  const ordered = [...revisions].sort((a, b) => a.revision - b.revision);
  for (let index = ordered.length - 1; index >= 0; index -= 1) {
    const revision = ordered[index];
    const before = index > 0 ? ordered[index - 1].effectiveFacts[field] : undefined;
    const changed = JSON.stringify(before) !== JSON.stringify(revision.effectiveFacts[field]);
    if (changed && revision.actorKind === 'user') return revision;
  }
  return null;
}

/** Number of the newest revision in the history (what the History tab lists last); null without revisions. */
export function latestRevisionNumber(revisions: readonly EventRevisionView[]): number | null {
  return revisions.reduce<number | null>((max, revision) => (max === null || revision.revision > max ? revision.revision : max), null);
}

/**
 * The event's current state and coding as the event row holds them now (O1): a current-state display reads
 * these, not the facts frozen into the latest revision, which are history ("at revision N").
 */
export function currentStateFacts(event: ProductionEventView): Record<string, unknown> {
  return {
    status: event.status,
    codingState: event.states.coding,
    physicalState: event.states.physical,
    rcaState: event.states.rca,
    reasonCodeId: event.reasonCodeId,
    impactCodeId: event.impactCodeId,
    physicalType: event.classification.physicalType,
    scheduleClass: event.classification.scheduleClass,
    oeeComponent: event.classification.oeeComponent,
    impactMode: event.classification.impactMode,
    ...(event.investigationPending === undefined ? {} : { investigationPending: event.investigationPending }),
  };
}

/** Who set the coding in force and when (page 30 Ask 3); null when the history has no coding entry. */
export interface LatestCoding {
  authorId: string | null;
  authorSource: string | null;
  createdAt: string;
}

/** The coding an entry holds: reason, impact, OEE code, schedule class, OEE component and impact mode. */
const CODING_FIELDS = ['reasonCodeId', 'impactCodeId', 'impactFraction', 'oeeCodeId', 'scheduleClass', 'oeeComponent', 'impactMode'] as const;

/** A split of the stop across reasons is not in the entry's columns; the entry's own before and after name it. */
function changedReasonWeights(entry: EventCodingView): boolean {
  if (!entry.newValues || !('reasonWeights' in entry.newValues)) return false;
  return JSON.stringify(entry.oldValues?.reasonWeights ?? null) !== JSON.stringify(entry.newValues.reasonWeights ?? null);
}

/** True when the entry changed the coding of the one before it (the first entry sets it). */
function changedCoding(entry: EventCodingView, before: EventCodingView | undefined): boolean {
  if (!before) return true;
  return CODING_FIELDS.some((field) => (entry[field] ?? null) !== (before[field] ?? null)) || changedReasonWeights(entry);
}

/**
 * The newest entry that changed a coding field (fix round 30.1): an entry that only linked or closed the investigation
 * keeps the coding, so it never becomes "Coded by".
 */
export function latestCoding(coding: readonly EventCodingView[]): LatestCoding | null {
  const ordered = [...coding].sort((a, b) => a.revision - b.revision);
  const changes = ordered.filter((entry, index) => changedCoding(entry, ordered[index - 1]));
  const inForce = changes[changes.length - 1];
  if (!inForce) return null;
  return { authorId: inForce.authorId, authorSource: inForce.authorSource ?? null, createdAt: inForce.createdAt };
}

/**
 * A source conflict's two sides (page 30 Ask 4): the field's value in use and the value the source last delivered, from
 * the revision history already loaded; null when the item names no field.
 */
export function conflictValues(item: Pick<EventReviewItemView, 'field'>, revisions: readonly EventRevisionView[]): { inUse: unknown; source: unknown } | null {
  if (!item.field) return null;
  const latest = latestFacts(revisions);
  return { inUse: latest.effective[item.field] ?? null, source: latest.source?.[item.field] ?? null };
}
