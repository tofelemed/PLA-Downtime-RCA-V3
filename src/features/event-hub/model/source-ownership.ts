import type { ProductionEventView } from '@/api/v2/types/events';
import { sourceNameText } from '@/features/ux-kit/labels/event-labels';

/** The interval of a non-manual event: PATCH refuses it (409 SOURCE_OWNED), so the form shows it read only. */
export const SOURCE_INTERVAL_FIELDS: readonly string[] = ['startTime', 'endTime', 'durationSeconds'];

/** Field names (PATCH = form names) of the event form a source can own and a user may override, with their labels. */
export const OVERRIDABLE_FORM_FIELDS: Readonly<Record<string, string>> = {
  physicalType: 'Type',
  scheduleClass: 'Schedule class',
  assetId: 'Asset',
  description: 'Description',
  impactMode: 'Impact on production',
  failureMode: 'Failure mode',
  quantity: 'Quantity',
  quantityUom: 'Quantity unit',
};

export interface SourceOwnership {
  /** the source in words ("PI", "OT"), never empty */
  source: string;
  /** true: start, end and duration belong to the source (read only) */
  intervalOwned: boolean;
  /** owned fields whose edit is recorded as a source override */
  overridable: ReadonlySet<string>;
  /** fields that already carry a user override (page 31 F8: "Already overridden" on the field) */
  overridden: ReadonlySet<string>;
}

/**
 * Marun E2E 1.5: the data source of an event (never its cause origin, which is the unit / asset "Origin"):
 * the source in words beside how it was recorded ("Unit state · Derived", UI review 30.16); a manual event says so.
 */
export function eventSourceText(event: Pick<ProductionEventView, 'source' | 'sourceKind'>, kindLabel: string): string {
  const source = sourceNameText(event.source);
  return event.sourceKind === 'manual' || !source ? kindLabel : `${source} · ${kindLabel}`;
}

/** Owner 13 Dec 2026: the event form names the plant's MQTT feed "OT" (the operational-technology source). */
export function otSourceText(name: string): string {
  return name.replace(/\bMQTT\b/gi, 'OT');
}

/** Where a source event comes from, in words (the stored name in screen words, `sourceNameText`; MQTT reads OT). */
export function sourceNameOf(event: Pick<ProductionEventView, 'source'>): string {
  const name = sourceNameText(event.source);
  return name ? otSourceText(name) : 'the source system';
}

/**
 * E-5: what the source owns of an event, from the server's `sourceOwnedFields` (the UI never decides):
 * the interval (refused on edit) and the overridable fields (an edit is recorded as an override).
 * No event (create) or an older server without the list: nothing is owned.
 */
export function sourceOwnershipOf(event: Pick<ProductionEventView, 'source' | 'sourceOwnedFields' | 'overriddenFields'> | null): SourceOwnership {
  const owned = event?.sourceOwnedFields ?? [];
  return {
    source: event ? sourceNameOf(event) : '',
    intervalOwned: owned.some((field) => SOURCE_INTERVAL_FIELDS.includes(field)),
    overridable: new Set(owned.filter((field) => !SOURCE_INTERVAL_FIELDS.includes(field))),
    overridden: new Set(event?.overriddenFields ?? []),
  };
}

/** The given fields the source owns as overridable, in their order. */
export function ownedFieldsOf(ownership: SourceOwnership, fields: readonly string[]): string[] {
  return fields.filter((field) => ownership.overridable.has(field));
}

/**
 * A PATCH body without the interval when the source owns it: the form shows it read only, so a value left
 * in an older draft is not sent (the server would refuse the whole save with 409 SOURCE_OWNED).
 */
export function withoutSourceInterval<T extends object>(changes: T, ownership: Pick<SourceOwnership, 'intervalOwned'>): T {
  if (!ownership.intervalOwned) return changes;
  return Object.fromEntries(Object.entries(changes).filter(([field]) => !SOURCE_INTERVAL_FIELDS.includes(field))) as T;
}

/** The source-owned values the event card names, in reading order. */
const OWNED_WORDS: ReadonlyArray<readonly [string, string]> = [
  ['startTime', 'start'],
  ['endTime', 'end'],
  ['assetId', 'asset'],
];

/** The source-owned start, end and asset of an event, in reading order, with their words. */
export function ownedFieldWords(event: Pick<ProductionEventView, 'sourceOwnedFields'>): Array<{ field: string; word: string }> {
  const owned = event.sourceOwnedFields ?? [];
  return OWNED_WORDS.filter(([field]) => owned.includes(field)).map(([field, word]) => ({ field, word }));
}

/** How the words join: ", " between, " and " before the last. */
export function joinWord(index: number, count: number): string {
  if (index === 0) return '';
  return index === count - 1 ? ' and ' : ', ';
}

/**
 * Page 30 ruling 11: the source's values in one phrase of the Source row ("start, end and asset come from it"), from the
 * server's `sourceOwnedFields`; null when the source owns none of them (or the event is manual).
 */
export function ownedFieldsPhrase(event: Pick<ProductionEventView, 'sourceOwnedFields'>): string | null {
  const words = ownedFieldWords(event);
  if (words.length === 0) return null;
  const list = words.map((entry, i) => `${joinWord(i, words.length)}${entry.word}`).join('');
  return `${list} ${words.length === 1 ? 'comes' : 'come'} from it`;
}
