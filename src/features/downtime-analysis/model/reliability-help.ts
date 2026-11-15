import type { ReliabilityRowView } from '@/api/v2/types/reports';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { formatDuration } from '@/features/ux-kit/format/duration';
import type { DigitSystem } from '@/lib/dates';
import { UNKNOWN_TIME_INFO } from '../components/data-coverage-note';
import { formatCount, REPAIR_COLUMNS } from './kpi-display';

/** The MTBF column's former ⓘ, word for word (page 17 ruling 6). */
export const MTBF_TEXT = 'Mean time between failures: operating time ÷ number of failures (SMRP 3.5.1)';

const [MTTR_COLUMN, RESTORE_COLUMN] = REPAIR_COLUMNS;

export interface ReliabilityHelpInput {
  /** the server's failure definition (`failureDefinition`), shown word for word; undefined before the response */
  definition: string | undefined;
  /** one row's figures as the table shows them ("HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min"), or null */
  example: string | null;
  /** runs, policy, coverage and as-of in words; null while unknown */
  basis: string | null;
  /** the server's note on repair evidence (`dataQuality.notes`), sent while a row has none; null otherwise */
  mttrNote: string | null;
}

/** A server sentence as a sentence: its own full stop when it has none. */
const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/**
 * The first row that shows an MTBF value as its cells read: unit, exposure ÷ failures = MTBF (`formatDuration`,
 * `formatCount`); null when no row has one. It formats the shown figures and computes nothing.
 */
export function mtbfExample(rows: readonly ReliabilityRowView[], unitName: (id: string) => string, digits?: DigitSystem): string | null {
  const row = rows.find((entry) => entry.mtbf.value !== null && entry.exposureSeconds !== null && entry.failures !== null);
  if (!row) return null;
  const exposure = formatDuration(row.exposureSeconds, 'long', digits);
  return `${unitName(row.unitId)} ${exposure} ÷ ${formatCount(row.failures, digits)} = ${formatDuration(row.mtbf.value, 'long', digits)}`;
}

const WHAT_IT_SHOWS: HelpSection = {
  heading: 'What it shows',
  text: 'One row per unit with a calculated period in the window: how often it failed (MTBF over its run time, and the failures behind it) and how long its failures took to repair and to restore production. Failures that start in the window are counted, over the run time of the periods that start in it. There is no total row: MTBF of several units is never the mean of their rows.',
};

function fitTogether(example: string | null): HelpSection {
  const formula = 'MTBF = Exposure ÷ Failures, on each row';
  return {
    heading: 'How the figures fit together',
    lines: [
      example ? `${formula}: ${example}` : formula,
      'No failure in the window: no MTBF. The row reads “No failures in the window” beside its exposure, never ∞ or 0',
      'Repeat stops of one incident count as one failure, at the incident’s start; a failure work order that overlaps a failed stop of the same asset is the same failure',
      'Mean active repair time (MTTR) and mean time to restore production are separate measures: one never stands in for the other',
      'Both means use failures restored in the window: a failure still open counts in Failures and in neither mean until it is restored',
    ],
  };
}

function figures(definition: string | undefined): HelpSection {
  const never = 'Planned stops, slowdowns and maintenance overruns are never failures.';
  return {
    heading: 'Figures',
    terms: [
      { term: 'Failures', text: definition ? `${sentence(definition)} ${never}` : never },
      { term: 'Exposure', text: `The unit’s run time in the window: the operating time MTBF is measured over. ${UNKNOWN_TIME_INFO}` },
      { term: 'MTBF', text: MTBF_TEXT },
      {
        term: MTTR_COLUMN.title,
        text: `${MTTR_COLUMN.note}: the diagnosis, repair and test time of restored failures that have work-order operations. MTTR here is repair time; the full outage is the next column.`,
      },
      { term: RESTORE_COLUMN.title, text: `${RESTORE_COLUMN.note}, over the failed stops restored in the window. A failure known only from a work order has no outage here.` },
    ],
  };
}

const WHERE_THEY_LEAD: HelpSection = {
  heading: 'Where the figures lead',
  text: 'No list of failures yet: the event list cannot filter by failure severity or failure mode, so Failures, MTBF and the two means open nothing, and a unit’s unplanned stops are not its failures. A stop’s failure detail (severity, failure mode) is on its event page. Which reasons and assets stop the units most, and Start investigation: Causes & Pareto.',
};

const MICRO_STOPS: HelpSection = {
  heading: 'Micro-stops',
  text: 'An unplanned stop shorter than the micro-stop threshold of the unit’s OEE policy is not a failure. The threshold is set per unit and asset class; reason codes listed as process trips are never micro-stops. “Include micro-stops” on the other Downtime pages does not change these figures.',
};

function whenMissing(mttrNote: string | null): HelpSection {
  const restoredNone = 'Also shown when no failure was restored at all.';
  return {
    heading: 'When figures are missing',
    terms: [
      { term: 'No failures in the window', text: 'No failure started in the window; Exposure shows how long the unit ran.' },
      { term: 'No restored failures in the window', text: 'No failure was restored in the window, so there is no outage to average.' },
      { term: 'No repair evidence', text: mttrNote ? `${sentence(mttrNote)} ${restoredNone}` : restoredNone },
      { term: 'No state data covers this window', text: 'No known run time, so no MTBF.' },
      { term: 'No calculated periods', text: 'The unit’s periods in the window have no calculation run yet.' },
      {
        term: 'A unit with no row',
        text: 'It has no calculated period in the window (no plan or calendar). Its stops are counted on calendar basis in the Downtime summary on Overview, where one MTBF covers all such units together.',
      },
      {
        term: 'Totals are incomplete',
        text: 'The note gives the share of periods calculated and how many are missing, the periods no approved plan or declared target covers, and how much of the window has state data; run time without state data is left out of Exposure.',
      },
      { term: 'No calculated period in this window', text: 'Nothing in the window is calculated yet.' },
    ],
  };
}

/**
 * The Reliability card's one help (page 17 rulings 6, 11, 14, 16–18, 20, 22): the server's failure definition and MTTR
 * note, the MTBF text and both repair notes word for word; how MTBF, exposure and failures fit together with one row as
 * shown; why nothing drills yet; the micro-stop rule and its source (no threshold value); the missing-data rules and the
 * data basis.
 */
export function reliabilityHelp({ definition, example, basis, mttrNote }: ReliabilityHelpInput): CardHelpContent {
  const sections: HelpSection[] = [
    WHAT_IT_SHOWS,
    fitTogether(example),
    figures(definition),
    WHERE_THEY_LEAD,
    MICRO_STOPS,
    whenMissing(mttrNote),
    ...(basis ? [{ heading: 'Data basis', text: basis }] : []),
  ];
  return { eyebrow: 'Downtime analysis', title: 'About reliability by unit', sections };
}
