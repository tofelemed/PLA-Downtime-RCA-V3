import type { components } from '@/api/v2/schema';
import type { BulkExclusionReason, BulkJobState } from '@/api/v2/types/event-operations';
import type { ReviewItemState } from '@/api/v2/types/events';

/**
 * Labels of production-event enums (spec §3.2 classification axes, DT11 state dimensions). The single
 * source of the state wording: `event-hub/model/event-states.ts` adds only tones. The API sends these as strings: show them with `labelOf(MAP, value)`.
 */
type EventDto = components['schemas']['CreateProductionEventV2Dto'];
export type PhysicalType = NonNullable<EventDto['physicalType']>;
export type ScheduleClass = NonNullable<EventDto['scheduleClass']>;
export type OeeComponent = NonNullable<EventDto['oeeComponent']>;
export type ImpactMode = NonNullable<EventDto['impactMode']>;

/** Backend `domain/events/event-classification.ts`. */
export type PhysicalState = 'open' | 'closed' | 'superseded' | 'retracted';
export type CodingState = 'uncoded' | 'coded' | 'reviewed';
export type EventRcaState = 'none' | 'required' | 'linked' | 'completed';
export type SourceKind = 'manual' | 'source' | 'derived' | 'imported';
/** Backend `production-event/revisions/event-revision.entity.ts`. */
export type RevisionKind = 'source' | 'user' | 'system' | 'retraction';
export type ActorKind = 'user' | 'connector' | 'system';

export const PHYSICAL_STATE_LABELS: Readonly<Record<PhysicalState, string>> = {
  open: 'Ongoing',
  closed: 'Ended',
  superseded: 'Superseded',
  retracted: 'Retracted',
};

/** "Not coded": the one word for an event without a reason on the Event Hub, its event page and form (page 29 Ask 2). */
export const CODING_STATE_LABELS: Readonly<Record<CodingState, string>> = {
  uncoded: 'Not coded',
  coded: 'Coded',
  reviewed: 'Reviewed',
};

/** An event's investigation state in the glossary's words (QA L10: "investigation", never "RCA" on screen). */
export const EVENT_RCA_STATE_LABELS: Readonly<Record<EventRcaState, string>> = {
  none: 'No investigation',
  required: 'Investigation recommended',
  linked: 'Investigation linked',
  completed: 'Investigation completed',
};

/** Event kind (physical type). */
export const PHYSICAL_TYPE_LABELS: Readonly<Record<PhysicalType, string>> = {
  downtime: 'Downtime',
  slowdown: 'Slowdown',
  quality_loss: 'Quality loss',
  production_output: 'Production output',
  advisory: 'Advisory',
  grade_transition: 'Grade transition',
  production_loss: 'Production loss',
};

export const SCHEDULE_CLASS_LABELS: Readonly<Record<ScheduleClass, string>> = {
  planned: 'Planned',
  unplanned: 'Unplanned',
  external: 'External',
  unknown: 'Not classified',
};

export const OEE_COMPONENT_LABELS: Readonly<Record<OeeComponent, string>> = {
  availability: 'Availability',
  performance: 'Performance',
  quality: 'Quality',
  idle: 'Idle',
  none: 'No OEE impact',
};

export const IMPACT_MODE_LABELS: Readonly<Record<ImpactMode, string>> = {
  none: 'No impact',
  full_stop: 'Full stop',
  fractional: 'Partial (fraction of rate)',
  measured: 'Measured',
};

export const SOURCE_KIND_LABELS: Readonly<Record<SourceKind, string>> = {
  manual: 'Entered manually',
  source: 'From a connected source',
  derived: 'Derived',
  imported: 'Imported',
};

/**
 * Stored source names in screen words (labels map at display only, design system §13 rule 17): the derived-stop writer
 * stores "State engine", which reads as what derives the stop, the unit state (UI review 30.16: no "engine" on screen).
 */
export const SOURCE_NAME_LABELS: Readonly<Record<string, string>> = {
  'State engine': 'Unit state',
};

/** An event's stored source name as people read it; other names (PI, MQTT, a connector) as stored; null for none. */
export function sourceNameText(source: string | null | undefined): string | null {
  const name = source?.trim();
  if (!name) return null;
  return SOURCE_NAME_LABELS[name] ?? name;
}

/**
 * Description prefixes in screen words, mapped at display only (UI review 30.17, owner D28): the derived-stop writer
 * stored "State engine: internal stop" before new stops were written without the prefix. The stored text is unchanged.
 */
export const DESCRIPTION_PREFIX_LABELS: Readonly<Record<string, string>> = {
  'State engine: ': 'Unit state: ',
};

/** An event's stored description as people read it: the writer's own prefix in screen words, the rest as written. */
export function eventDescriptionText(description: string): string {
  const prefix = Object.keys(DESCRIPTION_PREFIX_LABELS).find((stored) => description.startsWith(stored));
  return prefix ? `${DESCRIPTION_PREFIX_LABELS[prefix]}${description.slice(prefix.length)}` : description;
}

export const REVISION_KIND_LABELS: Readonly<Record<RevisionKind, string>> = {
  source: 'Source update',
  user: 'User change',
  system: 'System change',
  retraction: 'Retraction',
};

export const ACTOR_KIND_LABELS: Readonly<Record<ActorKind, string>> = {
  user: 'User',
  connector: 'Connector',
  system: 'System',
};

export const REVIEW_ITEM_STATE_LABELS: Readonly<Record<ReviewItemState, string>> = {
  open: 'Open',
  kept_override: 'Kept the manual value',
  accepted_source: 'Accepted the source value',
  dismissed: 'Dismissed',
};

/** Review items of declared mode (production loss days); other kinds are shown humanized. */
export const DECLARED_REVIEW_KIND_LABELS: Readonly<Record<string, string>> = {
  declared_identity_mismatch: 'Planned − actual ≠ shortfall',
  declared_window_mismatch: 'Window does not match an accounting period',
  duplicate_declared_loss: 'Another production loss event covers this window',
  declared_grain_mismatch: "Does not fit the unit's PLA cadence",
  declared_unknown_shift: 'Shift not in the calendar',
  declared_date_window_mismatch: 'Window differs from the accounting period',
};

/** Review items a person can only dismiss: the declared-mode checks, a source re-coding of a coded stop and a stop's date. */
export const DISMISS_ONLY_REVIEW_KIND_LABELS: Readonly<Record<string, string>> = {
  ...DECLARED_REVIEW_KIND_LABELS,
  source_reason_changed: 'Source now reports a different reason',
  production_date_mismatch: "Production date differs from the plant's",
};

export const BULK_JOB_STATE_LABELS: Readonly<Record<BulkJobState, string>> = {
  queued: 'Queued',
  running: 'Running',
  completed: 'Completed',
  partial: 'Partly completed',
  failed: 'Failed',
};

export const BULK_EXCLUSION_LABELS: Readonly<Record<BulkExclusionReason, string>> = {
  not_found: 'Not found',
  duplicate: 'Listed twice',
  superseded: 'Replaced by a newer event',
  retracted: 'Retracted',
  stale_version: 'Changed by someone else',
  reason_code_not_usable: 'Reason code not usable at the stop start',
};

/** Field names of an event (revision facts, overridden fields, review items). */
export const EVENT_FIELD_LABELS: Readonly<Record<string, string>> = {
  unitId: 'Unit',
  assetId: 'Asset',
  planId: 'Plan',
  reasonCodeId: 'Reason',
  impactCodeId: 'Cost code',
  rcaId: 'Investigation',
  eventType: 'Event type',
  apmType: 'Event type',
  startTime: 'Start',
  endTime: 'End',
  durationSeconds: 'Duration',
  breachDuration: 'Breach duration',
  physicalType: 'Event kind',
  scheduleClass: 'Schedule class',
  oeeComponent: 'OEE component',
  impactMode: 'Impact',
  impactFraction: 'Impact fraction',
  codingState: 'Coding state',
  physicalState: 'Physical state',
  rcaState: 'RCA state',
  quantity: 'Quantity',
  quantityUom: 'Quantity unit',
  severity: 'Event severity',
  description: 'Description',
  comment: 'Comment',
  status: 'Status',
  source: 'Source',
  sourceKind: 'Source type',
};

/** Glossary (docs/GLOSSARY.md): a downtime event is a "stop"; the generic record of any kind is an "event". */
export type EventNoun = 'stop' | 'event';

export function eventNoun(physicalType: string | null | undefined): EventNoun {
  return physicalType === 'downtime' ? 'stop' : 'event';
}

/** "stop" only when every listed event is a downtime stop; a mixed or empty list is "event". */
export function eventNounOfAll(physicalTypes: ReadonlyArray<string | null | undefined>): EventNoun {
  return physicalTypes.length > 0 && physicalTypes.every((type) => type === 'downtime') ? 'stop' : 'event';
}

export function capitalizedNoun(noun: EventNoun): 'Stop' | 'Event' {
  return noun === 'stop' ? 'Stop' : 'Event';
}
