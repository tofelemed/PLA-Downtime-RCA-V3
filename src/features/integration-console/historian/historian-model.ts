import { formatDecimal } from '@/features/ux-kit/format/decimal';
import type { DigitSystem } from '@/lib/dates';
import type { SignalPreviewView } from '@/api/v2/types/integration-mappings';

export type SignalSample = SignalPreviewView['samples'][number];

/** At most this many signals share one trend (readable legend and bounded requests). */
export const MAX_TREND_SIGNALS = 5;
/** The server previews at most 31 days per request. */
export const MAX_TREND_DAYS = 31;
/** Points drawn per series; the table and the export always carry every sample. */
export const MAX_DRAWN_POINTS = 2000;

export interface TrendPoint {
  t: number;
  value: number;
}

const toNumber = (value: string | null): number | null => {
  if (value === null || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Numeric stored samples inside the window as chart points, in time order. */
function numericPoints(samples: readonly SignalSample[]): TrendPoint[] {
  const points: TrendPoint[] = [];
  for (const sample of samples) {
    const value = toNumber(sample.value);
    if (sample.inWindow && value !== null) points.push({ t: Date.parse(sample.observedAt), value });
  }
  return points;
}

/** Every `stride`-th point and the last one (display only: each drawn point is a stored sample). */
function thin(points: readonly TrendPoint[], stride: number): TrendPoint[] {
  if (stride <= 1) return [...points];
  const thinned: TrendPoint[] = [];
  for (let index = 0; index < points.length; index += stride) thinned.push(points[index]);
  const last = points[points.length - 1];
  if (thinned[thinned.length - 1] !== last) thinned.push(last);
  return thinned;
}

/**
 * Numeric samples inside the window as chart points, thinned by a fixed stride when there are more
 * than `max` (display only: no value is computed, each drawn point is a stored sample).
 */
export function trendPoints(samples: readonly SignalSample[], max = MAX_DRAWN_POINTS): TrendPoint[] {
  const points = numericPoints(samples);
  return points.length <= max ? points : thin(points, Math.ceil(points.length / max));
}

/** A stretch without samples longer than the signal bridges: the line breaks there (page 59 Ask 59.2). */
export interface TrendGap {
  from: number;
  to: number;
}

export interface TrendSegments {
  /** the line's pieces; a new piece starts after each gap */
  segments: TrendPoint[][];
  gaps: TrendGap[];
}

/**
 * The drawn line of one signal split where two consecutive stored samples are further apart than its `maxGapSeconds`
 * (page 59 ruling 12): display only, nothing is filled or computed. Each piece is thinned on its own, so thinning never
 * bridges a gap; together they keep at most about `max` points.
 */
export function trendSegments(samples: readonly SignalSample[], maxGapSeconds: number, max = MAX_DRAWN_POINTS): TrendSegments {
  const points = numericPoints(samples);
  const limitMs = maxGapSeconds * 1000;
  const pieces: TrendPoint[][] = [];
  const gaps: TrendGap[] = [];
  let current: TrendPoint[] = [];
  for (const point of points) {
    const previous = current[current.length - 1];
    if (previous && limitMs > 0 && point.t - previous.t > limitMs) {
      gaps.push({ from: previous.t, to: point.t });
      pieces.push(current);
      current = [];
    }
    current.push(point);
  }
  if (current.length > 0) pieces.push(current);
  const stride = points.length > max ? Math.ceil(points.length / max) : 1;
  return { segments: pieces.map((piece) => thin(piece, stride)), gaps };
}

/**
 * Why a chosen signal draws no line (page 59, UI review 59.4–59.5): it holds states (their names, in the order they
 * first appear) or other text, or it has no sample in the period. Null when it has numeric samples to draw.
 */
export type UnplottedReason = { kind: 'states'; states: string[] } | { kind: 'text' } | { kind: 'empty' };

export function unplottedReason(samples: readonly SignalSample[]): UnplottedReason | null {
  const inWindow = samples.filter((sample) => sample.inWindow);
  if (inWindow.length === 0) return { kind: 'empty' };
  if (numericPoints(samples).length > 0) return null;
  const states = [...new Set(inWindow.flatMap((sample) => (sample.stateName ? [sample.stateName] : [])))];
  return states.length > 0 ? { kind: 'states', states } : { kind: 'text' };
}

/** At most this many state names are listed in a note; the rest are counted. */
const MAX_LISTED_STATES = 5;

function stateList(states: readonly string[]): string {
  const listed = states.slice(0, MAX_LISTED_STATES).join(', ');
  const more = states.length - MAX_LISTED_STATES;
  return more > 0 ? `${listed} and ${more} more` : listed;
}

/**
 * The card's line for a signal the trend does not draw (UI review 59.4–59.5): its states or text are listed in the
 * Samples card; a signal with no sample in the period is never drawn as zero.
 */
export function unplottedText(name: string, reason: UnplottedReason): string {
  if (reason.kind === 'empty') return `${name}: no samples in this period.`;
  const holds = reason.kind === 'states' ? `states (${stateList(reason.states)})` : 'text values';
  return `${name} holds ${holds}, which the trend does not plot; its samples are listed below.`;
}

/** A sample's display value: the stored decimal without trailing zeros, or the state name, or "—". */
export function sampleValue(sample: SignalSample): string {
  if (sample.value === null) return sample.stateName ?? '—';
  return /^-?\d+\.\d+$/.test(sample.value) ? sample.value.replace(/\.?0+$/, '') : sample.value;
}

/** Fraction digits of a measured value in the sample table (QA L25: "986.47", not "986.467"). */
export const SAMPLE_FRACTION_DIGITS = 2;

/** A sample's value for the table: grouped with fixed precision, or the state name, or "—". */
export function sampleDisplayValue(sample: SignalSample, digits?: DigitSystem): string {
  if (sample.value === null) return sample.stateName ?? '—';
  return formatDecimal(sample.value, SAMPLE_FRACTION_DIGITS, digits);
}

const csvCell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** CSV of the samples in the window (ISO UTC times, values as stored) for one or more signals. */
export function samplesCsv(series: ReadonlyArray<{ name: string; samples: readonly SignalSample[] }>): string {
  const lines = ['signal,observed_at_utc,value,state,quality,revisions'];
  for (const entry of series) {
    for (const sample of entry.samples) {
      if (!sample.inWindow) continue;
      lines.push([entry.name, sample.observedAt, sample.value ?? '', sample.stateName ?? '', sample.quality, String(sample.revisions)].map(csvCell).join(','));
    }
  }
  return `${lines.join('\n')}\n`;
}

/** True when the period is longer than the server previews in one request. */
export function tooLong(from: string | null, to: string | null): boolean {
  if (!from || !to) return false;
  return Date.parse(to) - Date.parse(from) > MAX_TREND_DAYS * 86_400_000;
}
