import type { ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';
import type { GridWorkflowState } from '@/api/v2/types/period-overview';
import { CONTROLLABLE_TILE } from '@/features/downtime-analysis/model/kpi-display';
import { COVER_PHRASE } from '@/features/month-close/model/close-blockers';
import type { CardHelpContent, HelpTerm } from '@/features/ux-kit/card-help';
import { GRID_WORKFLOW_LABELS } from '@/features/ux-kit/labels';
import { formatShortDateTime, type DateDisplayOptions } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { DOWNTIME_TILES, NOT_FOR_ASSET } from './downtime-tile-model';
import { OEE_TILES, type PolicyLabels } from './oee-tile-model';
import { PLAN_TILES } from './plan-tile-model';

/**
 * The six card helps of the Dashboard (page 39 ruling 18, owner D10): one dialog per card under the eyebrow "Dashboard",
 * with the tile texts of the 22 toggletips it replaces, how the figures fit together with the live figures, the data
 * basis and where the tiles lead.
 */
const EYEBROW = 'Dashboard';

const STEP_WORDS: Readonly<Record<AnalyticsScope['trendBy'], string>> = { shift: 'by shift', day: 'by day', week: 'by week', month: 'by month' };

/** "Approved revisions only · 14 Oct 13:00 – 13 Nov 13:00 · by day · as of 13 Nov 13:00" (the window in the plant's form). */
export function dashboardBasis(scope: AnalyticsScope, asOf: string | undefined, opts: DateDisplayOptions): string {
  const window = `${formatShortDateTime(scope.from, opts)} – ${formatShortDateTime(scope.to, opts)}`;
  const parts = ['Approved revisions only', window, STEP_WORDS[scope.trendBy], asOf ? `as of ${formatShortDateTime(asOf, opts)}` : null];
  return parts.filter((part): part is string => part !== null).join(' · ');
}

const planMeaning = (id: string) => PLAN_TILES.find((tile) => tile.id === id)?.info ?? '';

export interface ProductionHelpInput {
  total: ReconciliationTrendBucketView | undefined;
  /** a quantity in the plant's digits with its unit ("115.00 t") */
  quantity: (value: string | null) => string;
  basis: string | null;
  declared: boolean;
}

function productionTerms(): HelpTerm[] {
  return [
    { term: 'Plan', text: planMeaning('plan') },
    { term: 'Actual', text: planMeaning('actual') },
    {
      term: 'Below plan',
      text: "Planned output that was not produced: each period's output under its plan, added up over the periods that missed it; a period above plan does not offset another. Not the accounting statement's Production shortfall, which is signed.",
    },
    { term: 'Explained by causes', text: 'Part of Below plan attributed to coded causes (stops, slow running, quality).' },
    {
      term: 'Not explained by a cause',
      text: "Part of Below plan no cause has been given for yet, including any tolerance adjustment and loss classified as unaccounted; never more than a period's own shortfall. Not the statement's Unaccounted loss.",
    },
    {
      term: 'Its notes',
      text: 'Its share of plan and of below plan; "Above target" when its share of below plan is above the improvement target of the reconciliation tolerance policies.',
    },
  ];
}

/** "About production vs plan": the identity with the live figures, each figure and its formula, the charts, the basis, the drills. */
export function productionHelp({ total, quantity, basis, declared }: ProductionHelpInput): CardHelpContent {
  const identity = total ? [`${quantity(total.explained)} + ${quantity(total.unexplained)} = ${quantity(total.shortfall)}`] : [];
  const lost = 'Lost tonnes by loss category.';
  return {
    eyebrow: EYEBROW,
    title: 'About production vs plan',
    sections: [
      { heading: 'What it shows', text: 'Planned and actual output of the approved periods in the window, how much fell below plan and how much of that the recorded causes explain.' },
      { heading: 'How the figures fit together', lines: ['Explained by causes + Not explained by a cause = Below plan', ...identity] },
      { heading: 'Figures', terms: productionTerms() },
      { heading: 'Where production was lost', text: declared ? `${lost} On a plant that declares its losses the three categories are the labels of the reason codes, not measured components.` : lost },
      { heading: 'Top loss reasons', text: 'The five largest loss reasons of the window in the selected unit. A row opens the events of its reason; "Not coded" collects the lines without a reason.' },
      ...(basis ? [{ heading: 'Data basis', text: basis }] : []),
      {
        heading: 'Where the tiles lead',
        text: "Plan, Actual and Below plan open the accounting statement's days; Explained by causes the loss breakdown; Not explained by a cause the periods with unaccounted loss. Each opens with approved figures only.",
      },
    ],
  };
}

export interface OeeHelpInput {
  labels: PolicyLabels;
  basis: string | null;
  declared: boolean;
}

/** "About OEE": the five tile texts word for word, A × P × Q, the trend, the basis; on a declared plant where its OEE comes from. */
export function oeeHelp({ labels, basis, declared }: OeeHelpInput): CardHelpContent {
  const what = { heading: 'What it shows', text: 'Operational OEE with its availability, performance and quality, and the reconciled PLA OEE, over the approved periods of the window.' };
  const declaredPart = { heading: 'Units that declare their losses', text: 'Their OEE is the declared actual good tonnes over the ideal and is labelled “from declared production”; performance and quality stay blank and their losses stay declared. A unit without a declared figure shows no OEE.' };
  return {
    eyebrow: EYEBROW,
    title: 'About OEE',
    sections: [
      what,
      { heading: 'How the figures fit together', lines: ['Availability × Performance × Quality = Operational OEE, over the same periods'] },
      { heading: 'Figures', terms: OEE_TILES.map((tile) => ({ term: tile.title, text: tile.meaning(labels) })) },
      { heading: 'OEE trend', text: 'The four operational figures per step of the window; "View values" lists them.' },
      ...(basis ? [{ heading: 'Data basis', text: basis }] : []),
      ...(declared ? [declaredPart] : []),
      { heading: 'Where the tiles lead', text: 'Each tile opens PLA › OEE with approved figures only.' },
    ],
  };
}

/** "About downtime": the tile texts word for word, the trend's classes, the micro-stop rule, the asset rule, the basis, the drills. */
export function downtimeHelp({ basis }: { basis: string | null }): CardHelpContent {
  const terms = [...DOWNTIME_TILES, CONTROLLABLE_TILE].map((tile) => ({ term: tile.title, text: tile.note }));
  return {
    eyebrow: EYEBROW,
    title: 'About downtime',
    sections: [
      { heading: 'What it shows', text: 'Stopped time of the approved periods by class, the number of stops, scheduled availability, the trend by class and the five largest unplanned causes.' },
      { heading: 'Figures', terms },
      { heading: 'Show controllable view', text: 'Adds Controllable availability beside the headline figures; Scheduled availability stays on screen.' },
      { heading: 'Downtime trend', text: 'Stopped time per step by schedule class, with the stop count; External and Not classified are drawn only when a step has them.' },
      {
        heading: 'Top unplanned causes',
        text: 'Micro-stops are left out of the causes unless the Downtime pages include them, so the bars can add up to less than Total downtime. "Not coded" collects the stops without a reason.',
      },
      { heading: 'One asset chosen', text: `Total downtime and Stops are the asset's own; the other tiles read "${NOT_FOR_ASSET}". The trend and the causes show the asset's unit.` },
      ...(basis ? [{ heading: 'Data basis', text: basis }] : []),
      {
        heading: 'Where the tiles lead',
        text: 'Each tile opens the stop records of the same units and window, approved only; Planned and Unplanned with their class. Under the causes, each reason opens its stops and "Not coded" the stops to code.',
      },
    ],
  };
}

/** The five investigation and action counts with today's tile texts, in display order. */
export const RCA_COUNT_TERMS: readonly HelpTerm[] = [
  { term: 'Open investigations', text: 'Investigations not closed' },
  { term: 'Overdue investigations', text: 'Open investigations past their due date' },
  { term: 'Open critical', text: 'Critical priority investigations, not closed' },
  { term: 'Overdue actions', text: 'Open or in-progress actions past their due date' },
  { term: 'Effectiveness pending', text: 'Actions waiting for their effectiveness result' },
];

/** "About asset reliability": the counts (plant-wide, not windowed), the MTBF chart and its rules, the most stopped assets. */
export function reliabilityHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About asset reliability',
    sections: [
      { heading: 'Investigations and actions', terms: RCA_COUNT_TERMS },
      { heading: 'Which investigations', text: 'The counts cover every unit of the plant and every date.' },
      {
        heading: 'MTBF and mean active repair time (MTTR)',
        text: 'By plant month; a window under 3 months shows the last 6 months. "MTBF falling 3 months in a row" when MTBF fell in each of the last three months. Failures and exposure are on Reliability (MTBF/MTTR).',
      },
      { heading: 'Most stopped assets', text: 'The five assets with the most stops in the window, with their downtime. An asset opens its stops in the Event Hub; "Repeat causes" opens the causes that keep coming back.' },
      { heading: 'Where the tiles lead', text: 'Each count opens its filtered list on RCA analysis: investigations, or actions of every owner.' },
    ],
  };
}

/** Today's workflow tile text. */
export const workflowMeaning = (state: GridWorkflowState) => `Production periods of the window in the workflow state "${GRID_WORKFLOW_LABELS[state]}".`;
export const OVERDUE_MEANING = 'Overdue (past the reconciliation deadline): periods still open after their reconciliation deadline.';

/** "About reconciliation": each workflow state, Overdue, which periods are counted (owner D22), where the tiles lead. */
export function reconciliationHelp(states: readonly GridWorkflowState[]): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About reconciliation',
    sections: [
      { heading: 'What it shows', text: 'Production periods of the window in each workflow state, and how many are past their reconciliation deadline.' },
      { heading: 'Counts', terms: [...states.map((state) => ({ term: GRID_WORKFLOW_LABELS[state], text: workflowMeaning(state) })), { term: 'Overdue', text: `${OVERDUE_MEANING} Time waiting for data is not counted.` }] },
      {
        heading: 'Which periods',
        text: `Periods with ${COVER_PHRASE} (a declared target on a unit that declares its losses): the same periods My work and Month close count. The others are named under the counts.`,
      },
      { heading: 'Where the tiles lead', text: 'Each state opens the list of its periods on Reconciliation & data quality; Overdue opens its overdue periods.' },
    ],
  };
}

/** "About latest loss events". */
export function latestEventsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About latest loss events',
    sections: [
      {
        heading: 'What it shows',
        text: 'The five newest stops, slowdowns, quality losses and production loss events of the window on the chosen units. "Ongoing" marks an event still running. A row opens the event; Event Hub lists them all.',
      },
    ],
  };
}
