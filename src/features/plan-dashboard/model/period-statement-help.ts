import type { LedgerKind } from '@/api/v2/types/period-overview';
import type { RevisionLifecycle } from '@/api/v2/types/reconciliation';
import type { HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import { labelOf, policyRefsLabel, REVISION_LIFECYCLE_LABELS } from '@/features/ux-kit/labels';
import { formatShortDateTime, type CalendarDisplayOptions } from '@/lib/dates';
import type { StatementHelpOptions } from './statement-help';

/** What the period statement's help states (page 10 ruling 13); every value is given, none is computed here. */
export interface PeriodStatementFacts {
  declared: boolean;
  ledger: LedgerKind;
  revision: { revision: number; lifecycle: RevisionLifecycle };
  run: { startedAt: string; completedAt: string | null } | null;
  policies: ReadonlyArray<{ kind: string; version: number | string }>;
  asOf: string | null;
  timezone: string;
  pref: CalendarDisplayOptions;
}

const DECLARED_BASIS =
  ' On this declared period, planned and actual come from the plant’s operational technology (OT) system (planned is the plan’s target when the calculation policy says so), and the loss lines share the shortfall by the reasons OT declared.';

const WHEN_MISSING =
  'A figure the period does not have reads "—", never 0: no plan target, no actuals yet, or the product parts of the period in different units of measure (then no statement is shown). A period not calculated yet has no statement: recompute it.';

function whatItShows({ revision, declared }: PeriodStatementFacts): string {
  const lifecycle = labelOf(REVISION_LIFECYCLE_LABELS, revision.lifecycle).toLowerCase();
  return `This period’s accounting on the revision chosen in the band, now revision ${revision.revision} (${lifecycle}), and on the plan ledger: what was planned, what was made, the shortfall, the losses by kind, the recovery that offsets them and what nobody has explained yet.${declared ? DECLARED_BASIS : ''}`;
}

function checks(declared: boolean): HelpSection {
  const terms: HelpTerm[] = [
    ...(declared ? [{ term: 'Recovery', text: 'The recovery shares the reconciliation took off the attributed loss.' }] : []),
    { term: 'Over-accounted', text: 'How much the causes claim beyond the shortfall: an error to correct, never good news.' },
    { term: 'Overproduction', text: 'Output above the plan target.' },
    { term: 'Tolerance threshold', text: 'The closing difference the tolerance allows on this period.' },
    { term: 'Tolerance', text: 'The reconciliation tolerance in force ("none" is zero). An absolute tolerance from a measurement uncertainty budget opens its justification; it turns red when the budget is missing or no longer matches.' },
    { term: 'Unaccounted state', text: 'The badge beside the checks, in the words of the period grid: Balanced or Within tolerance is closed; Unaccounted, Over-accounted and Conflict block submission.' },
  ];
  return { heading: 'Checks', terms };
}

const STOPS_CROSS_CHECK: HelpSection = {
  heading: 'Stops cross-check',
  text: 'The time of every stop recorded in this period, of every class, times the planned rate: what the stops would have cost by the plan. It is a comparison with the declared loss, never a loss line. The figure opens those stops in the Event Hub.',
};

function rawCalculation(declared: boolean): HelpSection {
  const capacity = declared ? ' On a declared period the capacity column is not computed.' : '';
  return { heading: 'Raw calculation', text: `The table under the statement: the calculation run’s figures on the plan and capacity ledgers, before loss-line decisions. The statement includes the saved decisions and manual lines.${capacity}` };
}

function ledgerPart({ declared, ledger }: PeriodStatementFacts): HelpSection {
  const chosen = ledger === 'capacity' ? ' The capacity ledger is chosen now, so the note above the statement says so.' : '';
  const capacity = declared ? ' On a declared period no capacity ledger is computed, so the band offers none.' : ' The Ledger choice in the band switches the raw calculation’s highlighted column, the waterfall and the Value tab.';
  return { heading: 'Ledger', text: `The statement and the loss lines are always on the plan ledger, against the plan target.${capacity}${chosen}` };
}

function dataBasis(facts: PeriodStatementFacts): HelpSection {
  const opts = { timeZone: facts.timezone, ...facts.pref };
  const run = facts.run ? `from the calculation run of ${formatShortDateTime(facts.run.completedAt ?? facts.run.startedAt, opts)}` : 'not calculated yet';
  const policies = facts.policies.length > 0 ? ` · ${policyRefsLabel(facts.policies)}` : '';
  const asOf = facts.asOf ? ` · as of ${formatShortDateTime(facts.asOf, opts)}` : '';
  return { heading: 'Data basis', text: `Figures of revision ${facts.revision.revision}, ${run}${policies}${asOf} · times on the plant clock.` };
}

/** The period page's texts for the shared statement help: one period on one revision, never a window of periods. */
export function periodStatementHelp(facts: PeriodStatementFacts): StatementHelpOptions {
  return {
    eyebrow: 'Production period',
    title: 'About the accounting result',
    whatItShows: whatItShows(facts),
    extra: [checks(facts.declared), ...(facts.declared ? [STOPS_CROSS_CHECK] : []), rawCalculation(facts.declared), ledgerPart(facts)],
    whenMissing: WHEN_MISSING,
    tail: [dataBasis(facts)],
  };
}
