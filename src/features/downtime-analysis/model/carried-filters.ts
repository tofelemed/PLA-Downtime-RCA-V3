import type { DowntimeFilters } from './downtime-filters';

/** A choice another page's figures apply that a stop view does not (page 14 ruling 6). */
export type CarriedKind = 'products' | 'shifts' | 'crews' | 'micro' | 'class';

/** The two views of Stops & timeline. */
export type StopsView = 'list' | 'timeline';

const CHOICE_WORDS: Partial<Record<CarriedKind, string>> = { products: 'product', shifts: 'shift', crews: 'crew' };

const TEXTS: Readonly<Record<StopsView, { lead: string; rest: string }>> = {
  list: { lead: 'Not applied to this list:', rest: 'It lists every stop of the units, window and schedule class.' },
  timeline: { lead: 'Not applied to the timeline:', rest: 'It draws every stop of the units and window, in every class.' },
};

/**
 * The choices carried in the URL from another page that this view does not apply: products, shifts, crews and
 * "Include micro-stops" on both views, and on the timeline also a schedule class (it draws every class). They stay in
 * the URL, so the next page applies them again.
 */
export function notAppliedKinds(filters: DowntimeFilters, view: StopsView): CarriedKind[] {
  const kinds: Array<[CarriedKind, boolean]> = [
    ['products', filters.productIds.length > 0],
    ['shifts', filters.shiftNames.length > 0],
    ['crews', filters.crewIds.length > 0],
    ['micro', filters.includeMicroStops],
    ['class', view === 'timeline' && filters.scheduleClass !== 'all'],
  ];
  return kinds.filter(([, carried]) => carried).map(([kind]) => kind);
}

/** "a", "a and b", "a, b and c". */
function listed(parts: readonly string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** "the product choice", "the product and shift choices", "the product, shift and crew choices"; null for none. */
function choicesPhrase(kinds: readonly CarriedKind[]): string | null {
  const words = kinds.map((kind) => CHOICE_WORDS[kind]).filter((word): word is string => Boolean(word));
  if (words.length === 0) return null;
  return `the ${listed(words)} ${words.length === 1 ? 'choice' : 'choices'}`;
}

/** The note's sentence: "Not applied to this list: the product and shift choices carried from another page. It lists …"; null when nothing is carried. */
export function notAppliedText(kinds: readonly CarriedKind[], view: StopsView): string | null {
  if (kinds.length === 0) return null;
  const parts = [choicesPhrase(kinds), kinds.includes('micro') ? '“Include micro-stops”' : null, kinds.includes('class') ? 'the schedule class' : null];
  const { lead, rest } = TEXTS[view];
  return `${lead} ${listed(parts.filter((part): part is string => part !== null))} carried from another page. ${rest}`;
}
