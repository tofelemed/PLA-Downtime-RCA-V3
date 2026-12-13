import type { ReliabilityRowView } from '@/api/v2/types/reports';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { formatDuration } from '@/features/ux-kit/format/duration';
import type { DigitSystem } from '@/lib/dates';
import { formatCount } from './kpi-display';

export interface ReliabilityHelpInput {
  /** the server's failure definition (`failureDefinition`), shown word for word; undefined before the response */
  definition: string | undefined;
  /** one row's figures as the page shows them ("HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min"), or null */
  example: string | null;
}

/**
 * The first row that shows an MTBF value as its figures read: unit, exposure ÷ failures = MTBF (`formatDuration`,
 * `formatCount`); null when no row has one. It formats the shown figures and computes nothing.
 */
export function mtbfExample(rows: readonly ReliabilityRowView[], unitName: (id: string) => string, digits?: DigitSystem): string | null {
  const row = rows.find((entry) => entry.mtbf.value !== null && entry.exposureSeconds !== null && entry.failures !== null);
  if (!row) return null;
  const exposure = formatDuration(row.exposureSeconds, 'long', digits);
  return `${unitName(row.unitId)} ${exposure} ÷ ${formatCount(row.failures, digits)} = ${formatDuration(row.mtbf.value, 'long', digits)}`;
}

/** The server's failure definition without its closing full stop, or the counted failures in words before the response. */
const failuresLine = (definition: string | undefined) =>
  `Failures: ${(definition ?? 'confirmed functional failures starting in the window').replace(/\.$/, '')}; repeat stops of one incident count once`;

/**
 * The Reliability card's "?" (owner 13 Dec 2026: the formulas only, trimmed): MTBF over its exposure with one row as
 * shown, the server's failure definition word for word, both repair means side by side (downtime-sme invariant 8) and
 * why there is no total over units. Each figure's meaning and why it is missing are on its card or cell.
 */
export function reliabilityHelp({ definition, example }: ReliabilityHelpInput): CardHelpContent {
  const mtbf = 'MTBF = Exposure ÷ Failures';
  return {
    eyebrow: 'Downtime analysis',
    title: 'About reliability by unit',
    sections: [
      {
        heading: 'Formulas',
        lines: [
          example ? `${mtbf}: ${example}` : mtbf,
          'Exposure = the unit’s run time in the window; time without state data is left out',
          failuresLine(definition),
          'Mean active repair time (MTTR) = active repair time from work orders ÷ failures restored in the window',
          'Mean time to restore production = outage from failure to production resumed ÷ failures restored in the window',
          'No total over units: MTBF of several units is never the mean of their rows',
        ],
      },
    ],
  };
}
