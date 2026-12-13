import type { CapacityGapRowView } from '@/api/v2/types/capacity-gap';
import type { RateKind } from '@/api/v2/types/profiles';
import { CHAIN_KINDS, kindLabel, productLabel, rateUnit } from './capacity-gap-model';

/** A bar of the ladder: an approved rate, a step down to the next rate, or a step up (the lower kind is higher). */
export type LadderTone = 'rate' | 'gap' | 'over';

export interface LadderPoint {
  key: string;
  /** the axis tick: the kind's name under a rate, nothing under a step */
  tick: string;
  /** [from, to] of the server's figures, as numbers for drawing only */
  range: [number, number];
  tone: LadderTone;
  /** the server's figure in the plant's digits, over the bar */
  label: string;
  /** the hover line */
  hover: string;
}

export interface Ladder {
  /** the axis unit: the first set chain kind's `uom/timebase` */
  unit: string | null;
  points: LadderPoint[];
  /** set kinds in another unit or timebase: never drawn on this axis (pla-sme invariant 13) */
  notDrawn: RateKind[];
}

export interface LadderFormat {
  decimal: (value: string) => string;
  percent: (ratio: string) => string;
}

const rateValue = (row: CapacityGapRowView, kind: RateKind) => row.rates[kind].value;

/** The drawn kinds: every set chain kind in the axis unit, in chain order; the others are named. */
export function drawnKinds(row: CapacityGapRowView): { unit: string | null; drawn: RateKind[]; notDrawn: RateKind[] } {
  const set = CHAIN_KINDS.filter((kind) => rateValue(row, kind) !== null);
  const unit = set.length > 0 ? rateUnit(row.rates[set[0]]) : null;
  const drawn = set.filter((kind) => rateUnit(row.rates[kind]) === unit);
  return { unit, drawn, notDrawn: set.filter((kind) => !drawn.includes(kind)) };
}

function ratePoint(row: CapacityGapRowView, kind: RateKind, unit: string | null, format: LadderFormat): LadderPoint {
  const value = rateValue(row, kind) as string;
  const text = format.decimal(value);
  return { key: kind, tick: kindLabel(kind), range: [0, Number(value)], tone: 'rate', label: text, hover: `${kindLabel(kind)}: ${text}${unit ? ` ${unit}` : ''}` };
}

/** The server's step between two drawn kinds as a floating bar from the lower rate to the upper one; null without a figure. */
function stepPoint(row: CapacityGapRowView, index: number, ladder: { unit: string | null; drawn: RateKind[] }, format: LadderFormat): LadderPoint | null {
  const upper = CHAIN_KINDS[index];
  const lower = CHAIN_KINDS[index + 1];
  const step = row.gaps.find((entry) => entry.upper === upper && entry.lower === lower);
  if (!lower || !step || step.gap === null || !ladder.drawn.includes(upper) || !ladder.drawn.includes(lower)) return null;
  const ends = [Number(rateValue(row, lower)), Number(rateValue(row, upper))].sort((a, b) => a - b) as [number, number];
  const text = format.decimal(step.gap);
  const share = step.ratio === null ? '' : ` · ${format.percent(step.ratio)} of ${kindLabel(upper)}`;
  return {
    key: `${upper}-${lower}`,
    tick: '',
    range: ends,
    tone: step.gap.startsWith('-') ? 'over' : 'gap',
    label: text,
    hover: `${kindLabel(upper)} − ${kindLabel(lower)}: ${text}${ladder.unit ? ` ${ladder.unit}` : ''}${share}`,
  };
}

/**
 * The rate ladder of one profile (nameplate → demonstrated → sustained → planning): each set rate as a bar from zero, the
 * server's step after it as a floating bar between the two rates. Only server figures are printed; the bar ends are the
 * two rates themselves, so nothing is computed. Kinds in another unit are left off the axis and named.
 */
export function ladderOf(row: CapacityGapRowView, format: LadderFormat): Ladder {
  const ladder = drawnKinds(row);
  const points = CHAIN_KINDS.flatMap((kind, index) => {
    if (!ladder.drawn.includes(kind)) return [];
    const step = stepPoint(row, index, ladder, format);
    return step ? [ratePoint(row, kind, ladder.unit, format), step] : [ratePoint(row, kind, ladder.unit, format)];
  });
  return { unit: ladder.unit, points, notDrawn: ladder.notDrawn };
}

/** The "!" of the ladder card when a set kind is in another unit; null otherwise. */
export function notDrawnText(notDrawn: readonly RateKind[]): string | null {
  return notDrawn.length > 0 ? `Different unit, not drawn: ${notDrawn.map(kindLabel).join(', ')}` : null;
}

/** A profile in the ladder's picker: the product (and mode), with its unit while the scope holds several units. */
export function profileOptionLabel(row: CapacityGapRowView, withUnit: boolean): string {
  return withUnit ? `${productLabel(row)} · ${row.unitName}` : productLabel(row);
}
