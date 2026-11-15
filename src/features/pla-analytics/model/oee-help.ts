import type { KpiAggregateView } from '@/api/v2/types/reports';
import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import type { DigitSystem } from '@/lib/dates';
import type { OeePolicy } from './analytics-scope';
import { findKpi, kpiText, OEE_METRIC_LABELS } from './display';
import { revisionSelectionLabel } from './links';
import { OEE_TILE_COMPONENTS, oeeMetricOf } from './oee-card';
import { EVENT_EDGES, OEE_FORMULAS, OEE_TERMS, PLAN_LEDGER_NOTE } from './oee-definitions';
import { TREND_POLICY_LABELS } from './view-modes';

/** A card's help on the OEE page (owner D10): "What it shows" (`info`) and its own parts; the card adds its runs to "Data basis". */
export interface OeeCardHelp {
  info: string;
  help: CardHelpContent;
}

export interface OeeHelpOptions {
  approvedOnly: boolean;
  digits?: DigitSystem;
}

const SUMMED = 'Figures are added up over the window’s periods first, then divided: never an average of percentages';

const INFO: Readonly<Record<OeePolicy, string>> = {
  operational:
    'How much of the scheduled time of the selected units became good output at the sustained rate, for the selected dates, with one row per unit. The stored results of each period’s calculation are added up. With “Include drafts” draft periods count too, and the card says Provisional.',
  reconciled:
    'OEE from the loss accounting on the capacity ledger, named separately and never mixed with OEE: how much of the capacity of the selected units became good output, judged by the classified losses, with one row per unit.',
};

/** "OEE 62.1 % · Availability 85.0 % · …" from the server's total, as the tiles say them; a missing figure is "not available". */
function liveFigures(policy: OeePolicy, total: readonly KpiAggregateView[], digits?: DigitSystem): string {
  const parts = OEE_TILE_COMPONENTS.map((component) => {
    const view = findKpi(total, oeeMetricOf(policy, component));
    const figure = (view?.value ?? null) === null ? 'not available' : kpiText(view, digits);
    return `${OEE_METRIC_LABELS[component]} ${figure}`;
  });
  return `With these figures: ${parts.join(' · ')}`;
}

const NO_OWN_LINK: Readonly<Record<OeePolicy, string>> = {
  operational: 'No link of its own: its rows are the units in the table; OEE over time is on Trends.',
  reconciled: 'No link of its own: the quantities behind it are the Overview waterfall with Ledger “Capacity”.',
};

/** Where each figure leads (rulings 5 and 6, pla-sme D3 and D4): the drills, why OEE has none, and how the lists differ. */
function leadTerms(policy: OeePolicy): HelpTerm[] {
  const ledger = policy === 'reconciled' ? ` ${PLAN_LEDGER_NOTE}` : '';
  return [
    { term: 'Availability, Performance', text: `Loss events ↗ opens the loss events of that component for the same units, dates and revision (Loss breakdown, Loss events).${ledger}` },
    { term: 'Quality', text: 'Dispositions ↗ opens the periods with their lot dispositions (Reconciliation & data quality).' },
    { term: 'OEE', text: NO_OWN_LINK[policy] },
    { term: 'A unit', text: 'Opens that unit’s loss events.' },
    { term: 'Differences', text: EVENT_EDGES },
  ];
}

const BASIS: Readonly<Record<OeePolicy, string>> = {
  operational: 'Periods whose start falls in the window, from their stored OEE results: scheduled time, run time and output at the sustained rate.',
  reconciled: 'Periods whose start falls in the window, from the capacity ledger of their stored results.',
};

const MISSING: Readonly<Record<OeePolicy, string>> = {
  operational:
    'A figure that cannot be computed reads “—” and “Not available” with the reason (for example no scheduled time, different OEE policies that cannot be combined, or missing inputs), never a default figure; the reason is said once under the tiles when all four share it. A figure above 100 % is kept and flagged “Above 100 %”. A unit that no approved plan or declared target covers says so. Periods without a calculation are left out and counted in the note above the cards. With one unit in scope the tiles are its row, so no table is shown.',
  reconciled:
    'The figures need a fully classified capacity ledger (nothing unaccounted); otherwise they read “Not available” with the reason, said once under the tiles when all four share it. Idle or no-planned-production quantity is kept out of the ratios. A unit that no approved plan or declared target covers says so. Periods without a calculation are left out and counted in the note above the cards. With one unit in scope the tiles are its row, so no table is shown.',
};

/**
 * The help of one OEE page card (page 5, rulings 10 and 11): the identity in words with the four live figures (no
 * product printed), each figure's meaning, where it leads, the data basis and the missing-data rules. AnalyticsCard
 * puts `info` first as "What it shows" and adds the runs, policy versions, coverage and as-of time to "Data basis".
 */
export function oeeCardHelp(policy: OeePolicy, total: readonly KpiAggregateView[] | undefined, { approvedOnly, digits }: OeeHelpOptions): OeeCardHelp {
  const sections: HelpSection[] = [
    { heading: 'How the figures fit together', lines: [...OEE_FORMULAS[policy], SUMMED, ...(total ? [liveFigures(policy, total, digits)] : [])] },
    { heading: 'Figures', terms: [...OEE_TERMS[policy], { term: 'Unit rows', text: 'The same four figures for each unit.' }] },
    { heading: 'Where the figures lead', terms: leadTerms(policy) },
    { heading: 'Data basis', text: `${revisionSelectionLabel(approvedOnly)}. ${BASIS[policy]}` },
    { heading: 'When figures are missing', text: MISSING[policy] },
  ];
  return { info: INFO[policy], help: { eyebrow: 'OEE', title: `About ${TREND_POLICY_LABELS[policy]}`, sections } };
}
