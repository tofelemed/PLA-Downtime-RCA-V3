import type { PeriodSummaryView, ResidualState } from '@/api/v2/types/period-overview';
import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import { GRID_WORKFLOW_LABELS } from '@/features/ux-kit/labels';
import { QUALITY_LABELS, RESIDUAL_LABELS } from './display';
import { gridNote } from './grid-notes';
import { GRID_STATES } from './period-grid-params';
import type { PeriodRegime } from './period-regime';
import { SLA_STAGE_LABELS } from './sla-labels';

export interface PeriodGridHelpArgs {
  /** the listed rows' regime (`listRegime`): the grid note's wording */
  regime: PeriodRegime;
  /** the plan window as text, e.g. "17 Oct 2026 06:00 – 18 Oct 2026 06:00" */
  window: string;
  /** the plan's basis and header target, e.g. "Quantity-based · header target 224 (profile unit)"; left out when unknown */
  planBasis?: string;
  /** the reconciliation SLA policy version the rows were timed with; null when no row has an SLA */
  slaVersion: number | null;
  timezone: string;
}

const RESIDUAL_ORDER: readonly ResidualState[] = ['balanced', 'within_tolerance', 'unaccounted', 'over_accounted', 'overproduction', 'conflict', 'not_computable'];
const QUALITY_ORDER = ['measured', 'partial', 'estimated', 'missing', 'excluded', 'complete', 'incomplete', 'provisional'] as const;

/** "a, b or c" */
const either = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`);

/** The SLA policy version of the listed rows (the first row that has an SLA); null when none has one. */
export function slaPolicyVersionOf(rows: readonly Pick<PeriodSummaryView, 'sla'>[]): number | null {
  return rows.find((row) => row.sla)?.sla?.policyVersion ?? null;
}

/** The declared-mode meaning of Attributed and Unaccounted, said only when the listed rows are declared. */
const DECLARED_ATTRIBUTED = ' In declared rows it is the shortfall booked to the reasons coded on the production loss event.';
const DECLARED_UNACCOUNTED = ' In declared rows it is the part of the shortfall without a reason.';

function figureTerms(slaVersion: number | null, regime: PeriodRegime): HelpTerm[] {
  const policy = slaVersion === null ? 'the reconciliation SLA policy' : `the reconciliation SLA policy version ${slaVersion}`;
  const stages = [SLA_STAGE_LABELS.preparation, SLA_STAGE_LABELS.review, SLA_STAGE_LABELS.not_due].join(', ');
  const declared = (text: string) => (regime.isDeclared ? text : '');
  return [
    { term: 'Period', text: 'The plant date and shift of the period, with its start time below; "Day" when the period spans its operational day.' },
    { term: 'Target', text: 'The plan target of the period, in the unit of its product profile.' },
    { term: 'Actual', text: 'Good output measured for the period. "x % covered" is the lowest share of time with measured actuals among the product parts of the period; "no actuals" when none has arrived.' },
    { term: 'Gap', text: 'The shortfall against the plan target, signed. The accounting statement calls it Production shortfall.' },
    {
      term: 'Attributed',
      text: `Loss explained by the period's lines after recovery, bridge lines included. On the accounting statement this is Net accounted loss plus the bridge part of Tolerance adjustment, so the two differ when a period has bridges.${declared(DECLARED_ATTRIBUTED)}`,
    },
    {
      term: 'Unaccounted',
      text: `The shortfall no cause explains, after tolerance, signed; the same figure as the statement's Unaccounted loss.${declared(DECLARED_UNACCOUNTED)} Its state: ${either(RESIDUAL_ORDER.map((state) => RESIDUAL_LABELS[state]))}. Unaccounted, Over-accounted and Conflict block submission.`,
    },
    { term: 'Data quality', text: `How the period's actuals were obtained: ${either(QUALITY_ORDER.map((key) => QUALITY_LABELS[key]))}.` },
    { term: 'Inputs', text: "Whether the period's inputs are open, complete or reconciled; \"Declared (OT)\" when every listed period takes its figures from OT. Not the workflow state." },
    { term: 'Workflow', text: `State of the shown revision: ${GRID_STATES.map((state) => GRID_WORKFLOW_LABELS[state]).join(', ')}. Each row's badge also marks whether its figures can still change.` },
    {
      term: 'Due',
      text: `What the period waits for (${stages}) and by when, under ${policy}; the stage word is left out where the Workflow badge already says it. Overdue, Waiting for data, Escalated to <role> and Rejected n× follow from the same policy.`,
    },
    { term: 'Calculated', text: "When the period's current calculation run finished (its start while it runs); \"—\" before the first run." },
  ];
}

const FILTER_TERMS: readonly HelpTerm[] = [
  { term: 'Workflow state', text: 'Lists the periods whose shown revision is in that state.' },
  { term: 'Unaccounted', text: '"Unaccounted only", or "Above tolerance": Unaccounted, Over-accounted and Conflict periods. A filtered list fills page by page ("Show more").' },
  { term: 'Figures of', text: '"Current revision": the open revision (draft or in review), else the approved one. "Approved revision only": approved revisions; a period never approved shows no figures.' },
  { term: 'Go to date', text: 'Starts the list at that plant date inside the plan; "From plan start" clears it.' },
];

const MISSING =
  '"—" means no figure is stored: no target, no actuals yet, or the product parts of the period have different units, which are never added (the state then reads Not computable). "Not calculated": no calculation run yet. A missing figure is never shown as zero.';

/**
 * The help of the "Production periods" card (page 9 rulings 10, 16–18; owner D10): the rows and the listed rows'
 * regime, how Gap, Attributed, Tolerance adjustment and Unaccounted fit together (the only place with formulas, UI
 * review 9.11), every column and filter, where a row leads, why a figure is missing and the data basis (the only place
 * with the window, the plan's basis and header target). Only the window, the header target and the SLA policy version
 * carry numbers.
 */
export function periodGridHelp({ regime, window, planBasis, slaVersion, timezone }: PeriodGridHelpArgs): CardHelpContent {
  const basis = planBasis ? ` · ${planBasis}` : '';
  const sections: HelpSection[] = [
    {
      heading: 'What it shows',
      text: `One row per production period of the plan's unit in the plan window, with the figures of the revision chosen in the band. ${gridNote(regime)}`,
    },
    {
      heading: 'How the figures fit together',
      text: 'Each row\'s figures fit together as below; the tolerance adjustment and the full accounting statement are on the period\'s page: open the row.',
      lines: ['Gap = Target − Actual (negative when the period produced above plan)', 'Gap = Attributed + Tolerance adjustment + Unaccounted'],
    },
    { heading: 'Figures', terms: figureTerms(slaVersion, regime) },
    { heading: 'Filters', terms: FILTER_TERMS },
    { heading: 'Where the rows lead', text: 'A row opens the period\'s accounting page on the same revision: its statement, loss lines, coding gate, review and approval, and day certification.' },
    { heading: 'When figures are missing', text: MISSING },
    {
      heading: 'Data basis',
      text: `Plan ledger · plan window ${window}${basis} · revision: as chosen under "Figures of" · each row in its own regime (shift or day, computed or declared) · plant time, ${timezone}.`,
    },
  ];
  return { eyebrow: 'Period accounting', title: 'About production periods', sections };
}
