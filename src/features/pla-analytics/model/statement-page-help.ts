import type { HelpSection } from '@/features/ux-kit/card-help';
import { statementRows } from '@/features/plan-dashboard/model/loss-accounting-statement';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { revisionSelectionLabel } from './links';
import { STATEMENT_COLUMNS } from './statement-page';

/** Where each Total figure leads (owner D11-1), or why it has no link of its own. */
export const TOTAL_LEADS: HelpSection = {
  heading: 'Where the figures lead',
  terms: [
    { term: 'Planned, actual good, shortfall', text: 'Per day ↗ opens the rows below: each day (or shift) with its own figures.' },
    { term: 'Equipment downtime, reduced throughput', text: 'Open the loss events of that component for the same units and dates (Loss breakdown › Loss events).' },
    { term: 'Quality loss', text: 'Opens the periods with their lot dispositions (Reconciliation & data quality).' },
    { term: 'Unaccounted loss', text: 'Reconciliation ↗ opens the periods with unaccounted or over-accounted loss.' },
    {
      term: 'Gross, recovery, net, tolerance',
      text: 'Sums and offsets of the rows above, with no records of their own: open a loss kind, or a day below. Event lists can differ from these figures at the window edges (events overlapping the window, periods starting in it).',
    },
  ],
};

/** Declared accounting (pla-sme §3.2, owner D11-3a): shown when every period of the window is declared. */
export const DECLARED_SECTION: HelpSection = {
  heading: 'Declared accounting',
  text: 'These periods are declared: the OT system states planned and actual, and the shortfall is split by each reason’s share. Equipment downtime, reduced throughput and quality are labels from the reason code, not measured stop time or rates; the uncoded share stays unaccounted. Stops create no loss lines here; the stops cross-check on the period page compares them.',
};

export interface BasisFacts {
  approvedOnly: boolean;
  policyVersion: string | null;
  /** "11 Nov 23:01" in the plant's format, or null */
  asOf: string | null;
}

/** What the figures are built from: revisions, window rule, ledger, policy and when the server produced them. */
export function basisSection({ approvedOnly, policyVersion, asOf }: BasisFacts): HelpSection {
  const produced = [policyVersion ? `OEE and loss policy ${policyVersion}` : null, asOf ? `as of ${asOf}` : null].filter(Boolean).join(' · ');
  return {
    heading: 'Data basis',
    text: `${revisionSelectionLabel(approvedOnly)}. Periods whose start falls in the window, on the plan ledger.${produced ? ` ${produced}.` : ''}`,
  };
}

/** The Per day card's columns, each with the statement figure it is and that figure's meaning. */
export function perDayColumnTerms(statement: LossStatementView | null) {
  // the ten columns are the statement's always-shown rows, so any statement of the window gives their meanings
  const meanings = new Map(statement ? statementRows(statement).map((row) => [row.key, row]) : []);
  return STATEMENT_COLUMNS.map(({ key, header }) => {
    const row = meanings.get(key);
    return { term: header, text: row ? `${row.label}: ${row.info}` : header };
  });
}

export const PER_DAY_WHAT: HelpSection = {
  heading: 'What it shows',
  text: 'One row per day (per shift when the plant accounts by shift, grouped under the day). Open a row for its full statement and the period page. "Show more" loads further days.',
};

export const REVISION_SECTION: HelpSection = {
  heading: 'Revision',
  terms: [
    { term: 'Approved', text: 'The period’s approved revision; it does not change.' },
    { term: 'Provisional', text: 'The open draft is shown because nothing is approved yet; it can change.' },
    { term: 'Not in selection', text: 'No revision of this period fits the revision choice (for example "Approved only").' },
  ],
};
