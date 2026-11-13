import { CODING_STATE_LABELS, labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { DEFAULT_PHYSICAL_STATES, MIN_SEARCH, type ArrayFilter, type EventFilterState, type OpenFilter } from './event-filters';

/** Names the summary needs for a single choice. */
export interface BandSummaryNames {
  unitName: (id: string) => string;
  reasonName: (id: string) => string;
}

/** The ongoing / ended select's words for a narrowing choice (its default says nothing). */
const OPEN_WORDS: Readonly<Record<OpenFilter, string | null>> = { any: null, open: 'Ongoing only', closed: 'Ended only' };

/** More filters named by count only ("3 more filters"); coding is named in its words. */
const COUNTED: readonly ArrayFilter[] = ['eventTypes', 'scheduleClasses', 'assetIds', 'verificationStates', 'rcaStates', 'sourceKinds', 'severities'];

/** One choice by its word, several by their count ("Downtime", "2 kinds"); nothing when none is ticked. */
function choiceWords(values: readonly string[], one: (value: string) => string, many: (count: number) => string): string | null {
  if (values.length === 0) return null;
  return values.length === 1 ? one(values[0]) : many(values.length);
}

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value) => b.includes(value));

/** How many More filters (other than coding) narrow the list: the default State does not count. */
function moreCount(filters: EventFilterState): number {
  const arrays = COUNTED.filter((field) => filters[field].length > 0).length;
  const state = sameList(filters.physicalStates, DEFAULT_PHYSICAL_STATES) ? 0 : 1;
  return arrays + state + [filters.possibleDuplicate, filters.possibleRepeat, filters.minDurationSeconds !== null].filter(Boolean).length;
}

function moreWords(count: number): string | null {
  if (count === 0) return null;
  return count === 1 ? '1 more filter' : `${count} more filters`;
}

/**
 * Page 29 ruling 2: what the Event Hub band is set to, in its controls' words, for the phone summary button: "All units ·
 * Last 30 days", then each narrowing ("Downtime", "2 reasons", "Ongoing only", "Not coded", "seal" in quotes,
 * "3 more filters").
 */
export function eventBandSummary(filters: EventFilterState, names: BandSummaryNames): string {
  const q = filters.q.trim();
  const parts = [
    choiceWords(filters.unitIds, names.unitName, (count) => `${count} units`) ?? 'All units',
    filters.windowLabel,
    choiceWords(filters.physicalTypes, (value) => labelOf(PHYSICAL_TYPE_LABELS, value), (count) => `${count} kinds`),
    choiceWords(filters.reasonIds, names.reasonName, (count) => `${count} reasons`),
    OPEN_WORDS[filters.isOpen],
    choiceWords(filters.codingStates, (value) => labelOf(CODING_STATE_LABELS, value), (count) => `${count} coding states`),
    q.length >= MIN_SEARCH ? `"${q}"` : null,
    moreWords(moreCount(filters)),
  ];
  return parts.filter((part): part is string => Boolean(part)).join(' · ');
}
