import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { tilesOf } from './kpi-display';

/** The four figures each column shows, in the summary's order. */
export const COMPARED_METRICS: readonly string[] = ['downtime_total', 'stop_count', 'mean_stop_duration', 'scheduled_availability'];

/** A window whose read has no calculation run (page 16 ruling 7): its data basis in words. */
export const NO_RUN_BASIS = 'no calculation run';

const WHAT_IT_SHOWS: HelpSection = {
  heading: 'What it shows',
  text: 'The window in the band beside the window of the same length right before it: four headline figures each, for the same units, products, shifts, crews, schedule class, micro-stop choice and revision. Each column is read on its own; nothing is subtracted, so compare them side by side.',
};

const FIT: HelpSection = {
  heading: 'How the figures fit together',
  lines: [
    'Each window sums the periods that start in it (the plant’s production days)',
    'Total downtime counts stop time in the calendar window, including time outside the schedule and micro-stops; Stops leaves micro-stops out',
    'Scheduled availability = run time ÷ scheduled time; planned and external stops inside the schedule count as stops; time without state data is left out of both',
    'Mean completed stop is over the stops completed in the window; open stops are left out',
    'With a schedule class chosen, only Total downtime and Stops are split by class',
  ],
};

const LEADS: HelpSection = {
  heading: 'Where the figures lead',
  terms: [
    {
      term: 'Stop records',
      text: 'Stops & timeline › Stop records of that column’s window, same units and schedule class, as on the Overview. It lists stops overlapping the window and does not carry products, shifts, crews or “Include micro-stops”.',
    },
  ],
};

const WHEN_MISSING: HelpSection = {
  heading: 'When figures are missing',
  terms: [
    { term: 'No calculated period in this window', text: 'No calculated period of these units starts in that window. The column then carries no status: nothing in it is approved or provisional.' },
    { term: '— · Not available', text: 'No value is available; the reason is under the tile, e.g. “No completed stops in the window”, “Not split by schedule class”.' },
    { term: 'Totals are incomplete', text: 'Per column: the share of periods calculated and how many are missing, the periods no approved plan or declared target covers, and how much of the window state data covers.' },
    { term: 'Above 100 %', text: 'Kept as an exception, never capped.' },
  ],
};

export interface ComparisonHelpInput {
  /** the earlier window's revision, runs, policy and coverage in words, `NO_RUN_BASIS`, or null while unknown */
  previousBasis: string | null;
  /** the chosen window's, or null while unknown */
  thisBasis: string | null;
}

/** Both windows' bases, then what the export takes. */
function dataBasis({ previousBasis, thisBasis }: ComparisonHelpInput): string {
  const parts = [previousBasis && `Previous window: ${previousBasis}.`, thisBasis && `This window: ${thisBasis}.`, 'Export period summary exports this window.'];
  return parts.filter(Boolean).join(' ');
}

/**
 * The previous-period comparison's one help (page 16 rulings 7–9, 14–17): what the two columns hold, each figure's basis,
 * the four definitions word for word, where a tile leads, the missing-data rules and both windows' data basis.
 */
export function comparisonHelp(input: ComparisonHelpInput): CardHelpContent {
  const figures: HelpSection = { heading: 'Figures', terms: tilesOf(COMPARED_METRICS).map((tile) => ({ term: tile.title, text: tile.note })) };
  return {
    eyebrow: 'Downtime analysis',
    title: 'About Previous-period comparison',
    sections: [WHAT_IT_SHOWS, FIT, figures, LEADS, WHEN_MISSING, { heading: 'Data basis', text: dataBasis(input) }],
  };
}
