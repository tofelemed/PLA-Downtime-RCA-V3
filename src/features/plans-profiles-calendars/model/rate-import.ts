/** The rate file's columns, in the order and spelling its first line must carry (the file format, UI review 53.6). */
export const RATE_FILE_COLUMNS = ['unitCode', 'productCode', 'operatingMode', 'rate', 'timebase', 'effectiveFrom', 'effectiveTo'] as const;

/** What a rate file holds: budget (monthly), forecast (daily) or MPC rates (stored as sustained rates). */
export type ImportKind = 'budget' | 'forecast' | 'mpc';

/** The kinds as the import names them (the kind select and the status card). */
export const RATE_KIND_NAMES: Readonly<Record<ImportKind, string>> = { budget: 'Budget', forecast: 'Forecast', mpc: 'MPC' };

/** The kind select's options, with the grain each file carries. */
export const IMPORT_KIND_OPTIONS: readonly { value: ImportKind; label: string }[] = [
  { value: 'budget', label: 'Budget (monthly)' },
  { value: 'forecast', label: 'Forecast (daily)' },
  { value: 'mpc', label: 'MPC (becomes sustained)' },
];

/** The paste field's placeholder: the first line, with zero-width spaces after the commas so it breaks only there. */
export const RATE_FILE_PLACEHOLDER = RATE_FILE_COLUMNS.join(',\u200b');

/** What the import form sends: the kind, the document reference and the CSV text. */
export interface RateImportInputs {
  kind?: string;
  externalId: string;
  csv: string;
}

const sameInputs = (a: RateImportInputs, b: RateImportInputs) => a.kind === b.kind && a.externalId === b.externalId && a.csv === b.csv;

/**
 * Why "Import" is unavailable (QA planning): the document reference and the file are both required, and a
 * file already sent is not sent again until the file, its reference or its kind changes (no double import).
 */
export function importBlockedReason(inputs: RateImportInputs, sent: RateImportInputs | null = null): string | null {
  if (!inputs.csv.trim() && !inputs.externalId.trim()) return 'Choose a file and enter its document reference first.';
  if (!inputs.csv.trim()) return 'Choose a file first (or paste its lines).';
  if (!inputs.externalId.trim()) return 'Enter the document reference first.';
  if (sent && sameInputs(inputs, sent)) return 'This file was sent. Change the file or its reference to import again.';
  return null;
}

/** The counts a rate import reports (`counts`). */
export interface ImportCounts {
  rows?: number;
  inserted?: number;
  retired?: number;
  errors?: number;
}

/**
 * "42 lines read · 40 imported · 2 earlier versions retired" (page 53 ruling 18): the server's counts in words, only the
 * non-zero parts after the lines read; refused lines are listed in their own table.
 */
export function importCountsText(counts: ImportCounts, number: (value: number) => string): string {
  const parts = [`${number(counts.rows ?? 0)} ${counts.rows === 1 ? 'line' : 'lines'} read`];
  if (counts.inserted) parts.push(`${number(counts.inserted)} imported`);
  if (counts.retired) parts.push(`${number(counts.retired)} earlier ${counts.retired === 1 ? 'version' : 'versions'} retired`);
  if (counts.errors) parts.push(`${number(counts.errors)} refused`);
  return parts.join(' · ');
}

/** A rate import's state in words and its tone (page 53 ruling 18; owner D24, Ask 53.2). */
export const IMPORT_STATES: Readonly<Record<string, { label: string; tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger' }>> = {
  queued: { label: 'Waiting', tone: 'neutral' },
  running: { label: 'Running', tone: 'info' },
  awaiting_approval: { label: 'Waiting for approval', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  partial: { label: 'Completed with refused lines', tone: 'warning' },
  returned: { label: 'Returned', tone: 'neutral' },
  failed: { label: 'Failed', tone: 'danger' },
};
