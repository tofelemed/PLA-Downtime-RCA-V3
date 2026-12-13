/**
 * Recharts text helpers shared by the analysis charts. Tooltip text in the foreground colour on the popover
 * surface (axe colour-contrast: series colours are too light as text on white, QA L27).
 */
export const CHART_TOOLTIP_STYLE = {
  contentStyle: { backgroundColor: 'var(--popover)', borderColor: 'var(--border)', color: 'var(--popover-foreground)' },
  labelStyle: { color: 'var(--popover-foreground)' },
  itemStyle: { color: 'var(--popover-foreground)' },
} as const;

/**
 * An axis tick that never wraps: Recharts breaks tick text at spaces, so "1 h 15 min" read "1 h 15min"
 * (QA L25). Non-breaking spaces keep the words on one line.
 */
export function unbreakable(text: string): string {
  return text.replace(/ /g, ' ');
}

/**
 * A category axis' tick formatter that shows each row's own tick for its label (a date without its year, a reason's
 * code), so the tooltip keeps the full label; a label without a tick reads as it is.
 */
export function tickFormatterOf(rows: ReadonlyArray<{ label: string; tick?: string }>): (value: unknown) => string {
  const ticks = new Map(rows.map((row) => [row.label, row.tick ?? row.label]));
  return (value) => ticks.get(String(value)) ?? String(value);
}

/** Tick text of the analysis charts: 11 px; 0.7 em a character is wide enough for capital reason codes. */
const TICK_FONT = 11;
const CHAR_EM = 0.7;
const TICK_MARGIN = 4;
const MIN_LEFT = 8;
/** The analysis charts slant category ticks by 35°. */
const SLANT = (35 * Math.PI) / 180;

/**
 * Room a slanted (−35°, end-anchored) category axis needs so that no tick is clipped (UI review 39.5): the left margin
 * beyond the y axis for the first tick, which runs left from its bar, and the axis height for the longest tick.
 */
export function slantedAxisRoom(ticks: readonly string[], yAxisWidth: number, minHeight: number): { left: number; height: number } {
  const width = (text: string) => text.length * TICK_FONT * CHAR_EM;
  const first = width(ticks[0] ?? '');
  const longest = Math.max(0, ...ticks.map(width));
  return {
    left: Math.max(MIN_LEFT, Math.ceil(first * Math.cos(SLANT) - yAxisWidth)),
    height: Math.max(minHeight, Math.ceil(longest * Math.sin(SLANT) + TICK_FONT * Math.cos(SLANT) + TICK_MARGIN)),
  };
}

/**
 * A category tick as at most `maxLines` lines of whole words, each up to `maxChars` long (a longer word keeps its own
 * line); words that do not fit end the last line with "…". For a level axis of long names (the waterfall's steps), so
 * no tick is slanted or clipped; the tooltip and the values table keep the full name.
 */
export function wrapTick(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1]}…`;
  return kept;
}
