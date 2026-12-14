import { wrapTick } from '@/features/ux-kit/chart-text';

/** The widest name column: two 12 px lines of up to 30 characters (a reason's code and name); the tooltip keeps the full name. */
export const NAME_AXIS_WIDTH = 220;
/** The narrowest name column, and the room per character of a 12 px label (a generous average, so no name is clipped). */
const MIN_NAME_WIDTH = 48;
const CHAR_WIDTH = 7;
/** The gap between a right-aligned name and its bar. */
const NAME_GAP = 12;
const NAME_CHARS = 30;
const NAME_LINES = 2;
/** Each bar's row (owner 13 Dec 2026, round 2: less congested): an 18 px bar and an 18 px gap, room for a two-line name. */
export const BAR_SIZE = 18;
const ROW_HEIGHT = 36;
/** The value axis under the bars and the plot's top and bottom margins. */
const AXIS_HEIGHT = 32;
const MIN_HEIGHT = 120;

/** The plot height from the bar count: one row per bar, so ten bars take 392 px, never under 120 px. */
export const paretoPlotHeight = (bars: number) => Math.max(MIN_HEIGHT, bars * ROW_HEIGHT + AXIS_HEIGHT);

/**
 * The name column sized to the names drawn (owner 14 Dec 2026, "left aligned to the container"): the longest wrapped line
 * plus the gap to the bars, between 48 and 220 px, so short names (units) start the plot near the card's edge.
 */
export function paretoNameWidth(names: readonly string[]): number {
  const longest = Math.max(0, ...names.flatMap((name) => paretoNameLines(name).map((line) => line.length)));
  return Math.min(NAME_AXIS_WIDTH, Math.max(MIN_NAME_WIDTH, Math.ceil(longest * CHAR_WIDTH + NAME_GAP)));
}

/** A name as at most two lines of whole words; a word longer than a line, or a third line, ends in "…". */
export function paretoNameLines(name: string): string[] {
  return wrapTick(name, NAME_CHARS, NAME_LINES).map((line) => (line.length > NAME_CHARS ? `${line.slice(0, NAME_CHARS - 1)}…` : line));
}
