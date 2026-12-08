import type { LossStatementView } from '@/api/v2/types/loss-statement';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { recoveryLabel, statementRows, type StatementRow } from './loss-accounting-statement';

/** A server figure as text with its unit ("140.000 t"); "—" when unknown. */
export type FigureText = (value: string | null) => string;

const KIND_KEYS: ReadonlySet<keyof LossStatementView> = new Set([
  'availability',
  'performance',
  'quality',
  'transitionWithinStandard',
  'transitionOverStandard',
  'idleNoDemand',
  'unaccountedClassified',
]);

const lower = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const STATEMENT_WHAT_IT_SHOWS =
  'The production accounting of the selected units and dates as one statement: what was planned, what was made, the shortfall, and how the shortfall is explained — losses by kind, the recovery that offsets them and what nobody has explained yet. Each period’s stored figures are added up. With "Approved only" it uses approved revisions only; with "Include drafts" it uses drafts too, and the card says Provisional.';

export const STATEMENT_WHEN_MISSING =
  'A period with no approved revision in this selection, or with no calculation, target or actuals yet, is left out of the total and counted in the warning note. When the selected units report in different units of measure, no total is shown; each period is listed on its own.';

/** The statement's identity, line by line, with the server's figures (the lines of `identityText`). */
export function identityLines(s: LossStatementView, text: FigureText): string[] {
  const kinds = statementRows(s).filter((row) => KIND_KEYS.has(row.key)).map((row) => `${lower(row.label)} ${text(row.value)}`);
  const tolerance = Number(s.toleranceAdjustment) === 0 ? '' : ` + tolerance adjustment ${text(s.toleranceAdjustment)}`;
  return [
    `Planned ${text(s.planned)} − actual good ${text(s.actual)} = shortfall ${text(s.shortfall)}`,
    `${upperFirst(kinds.join(' + '))} = gross attributed ${text(s.grossAttributed)}`,
    `Gross attributed ${text(s.grossAttributed)} − ${lower(recoveryLabel(s))} ${text(s.recovery)} = net accounted ${text(s.netAccounted)}`,
    `Net accounted ${text(s.netAccounted)}${tolerance} + unaccounted ${text(s.unaccounted)} = shortfall ${text(s.shortfall)}`,
  ];
}

export interface StatementHelpOptions {
  eyebrow?: string;
  title?: string;
  /** the figures in the order the card shows them; the statement's order when absent */
  figures?: readonly StatementRow[];
  /** "What it shows" of a host whose statement is not a window of periods (the period page); the PLA text when absent */
  whatItShows?: string;
  /** further parts after the figure meanings (where figures lead, declared basis, data basis) */
  extra?: readonly HelpSection[];
  /** "When figures are missing" of such a host; the PLA text when absent */
  whenMissing?: string;
  /** parts after the missing-data rules (the period page's data basis) */
  tail?: readonly HelpSection[];
}

/**
 * The help of a loss accounting statement (owner D10): what it shows, how the figures fit together with the
 * server's figures, each figure's meaning, any further parts, and what happens when figures are missing.
 */
export function statementHelp(statement: LossStatementView, text: FigureText, options: StatementHelpOptions = {}): CardHelpContent {
  const figures = options.figures ?? statementRows(statement);
  return {
    eyebrow: options.eyebrow,
    title: options.title,
    sections: [
      { heading: 'What it shows', text: options.whatItShows ?? STATEMENT_WHAT_IT_SHOWS },
      { heading: 'How the figures fit together', lines: identityLines(statement, text) },
      { heading: 'Figures', terms: figures.map((row) => ({ term: row.label, text: row.info })) },
      ...(options.extra ?? []),
      { heading: 'When figures are missing', text: options.whenMissing ?? STATEMENT_WHEN_MISSING },
      ...(options.tail ?? []),
    ],
  };
}
