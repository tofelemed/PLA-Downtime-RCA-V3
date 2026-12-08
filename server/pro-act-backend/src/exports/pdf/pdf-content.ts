import { ExportReportType } from '../entities/export-job.entity';
import { ExportLabels } from '../export-labels';
import { ExportHeader, RenderSource } from '../export-report';
import {
  actualsQualityLabel,
  kindLabel,
  lineSourceLabel,
  reasonText,
  stateLabel,
} from '../export-words';
import { ExportPresentation, PdfColumn } from './pdf-model';
import { lineValue, sliceValue } from './pdf-value';
import {
  NO_VALUE,
  plantDateTime,
  plantNumber,
  plantRange,
  PlantFormat,
} from './plant-format';

/** Quantities are printed with this many fraction digits (stored values keep 8). */
const QUANTITY_PLACES = 2;

export const REPORT_TITLES: Record<ExportReportType, string> = {
  period_summary: 'Period summary',
  loss_lines: 'Loss lines',
  rca_case: 'Investigation report',
  ops_report: 'Operating report',
};

/** The content of one approved revision, before it is cut into pages. */
export interface PdfSection {
  heading: string;
  label: { text: string; tone: 'approved' };
  facts: Array<[string, string]>;
  columns: readonly PdfColumn[];
  rows: string[][];
}

const col = (
  label: string,
  width: number,
  align: PdfColumn['align'] = 'right',
): PdfColumn => ({ label, width, align });

export const PDF_COLUMNS: Record<ExportReportType, readonly PdfColumn[]> = {
  period_summary: [
    col('Product', 16, 'left'),
    col('UoM', 6, 'left'),
    col('Target', 10),
    col('Actual', 10),
    col('Gap', 10),
    col('Attributed', 10),
    col('Unaccounted', 10),
    col('Loss value', 16),
    col('Actuals', 12, 'left'),
  ],
  loss_lines: [
    col('Product', 12, 'left'),
    col('Line', 10, 'left'),
    col('Kind', 12, 'left'),
    col('State', 9, 'left'),
    col('Quantity', 9),
    col('UoM', 5, 'left'),
    col('Basis', 11, 'left'),
    col('Loss value', 14),
    col('Reason', 18, 'left'),
  ],
  // item 2.5: the case PDF lays out its own tables (`rca-case/rca-case-pdf.ts`)
  rca_case: [],
  ops_report: [],
};

const formatOf = (p: ExportPresentation): PlantFormat => ({
  timezone: p.timezone,
  calendar: p.calendar,
  digits: p.digits,
});

const qty = (value: string | null, p: ExportPresentation) =>
  plantNumber(value, QUANTITY_PLACES, p.digits);

const productOf = (source: RenderSource, sliceId: string) =>
  source.sliceProducts[sliceId]?.productName ?? NO_VALUE;

/** Plain words of a loss line's basis (pilot regression G3: the raw key was printed). */
const LOSS_BASIS_WORDS: Readonly<Record<string, string>> = {
  sustained_rate: 'Sustained rate',
  planning_rate: 'Planning rate',
  measured: 'Measured',
  declared: 'Declared',
};

function basisWords(basis: string | null | undefined): string {
  if (!basis) return NO_VALUE;
  return LOSS_BASIS_WORDS[basis] ?? basis.replace(/_/g, ' ');
}

/** Plain words of the valuation basis printed with the loss values (the CSV's `valuation_view`). */
export const VALUATION_BASIS_LABELS: Readonly<Record<string, string>> = {
  contribution_margin: 'Contribution margin',
  standard_cost: 'Standard cost',
  economic_impact: 'Economic impact (lost sales + incremental costs)',
};

/** The valuation basis of an approved revision's loss values; unvalued snapshots have none. */
export function basisText(source: RenderSource, withPolicy = true): string {
  const valuation = source.reviewed.valuation;
  if (!valuation) return 'Not valued';
  const basis =
    VALUATION_BASIS_LABELS[valuation.defaultView] ?? valuation.defaultView;
  const policy =
    !withPolicy || valuation.policyVersion === null
      ? ''
      : ` (valuation policy version ${valuation.policyVersion})`;
  return `${basis}${policy}`;
}

/**
 * The window on the plant clock, or — for an export of named revisions, which has no window — the
 * selection itself under its own label (pilot regression G3: the count was printed as the window).
 */
function selectionFact(
  filters: ExportHeader['filters'],
  f: PlantFormat,
): [string, string] {
  if (filters.from && filters.to) {
    return ['Window (plant time)', plantRange(filters.from, filters.to, f)];
  }
  const count = filters.revisionIds?.length ?? 0;
  const noun = count === 1 ? 'revision' : 'revisions';
  return ['Selection', `${count} named approved ${noun}`];
}

/** Cover facts: plant, report, window on the plant clock, selection, request, display settings. */
export function coverFacts(
  header: ExportHeader,
  p: ExportPresentation,
): Array<[string, string]> {
  const f = formatOf(p);
  const { filters } = header;
  return [
    ['Plant', p.plantName],
    ['Report', REPORT_TITLES[header.reportType]],
    ['Status', 'Approved revisions only'],
    selectionFact(filters, f),
    ['Period revisions', plantNumber(String(header.sourceCount), 0, p.digits)],
    ['Requested', plantDateTime(header.requestedAt, f)],
    ['Requested by', header.labels?.requestedByName ?? NO_VALUE],
    ['Time zone', p.timezone ?? 'UTC'],
    ['Money shown in', p.currency],
    ['Export id', header.jobId],
  ];
}

function summaryRows(source: RenderSource, p: ExportPresentation) {
  return source.reviewed.slices.map((slice) => {
    const actuals = source.reviewed.actuals.find(
      (a) => a.sliceId === slice.sliceId,
    );
    return [
      productOf(source, slice.sliceId),
      slice.uom ?? NO_VALUE,
      qty(slice.target, p),
      qty(slice.actual, p),
      qty(slice.gap, p),
      qty(slice.attributed, p),
      qty(slice.residual, p),
      sliceValue(source.reviewed.valuation, slice.sliceId, p.digits),
      actualsQualityLabel(actuals?.qualityState) ?? NO_VALUE,
    ];
  });
}

const OWN_QUANTITY_ACTIONS = new Set(['manual', 'replace', 'tolerance']);

const word = (text: string | null) => text ?? NO_VALUE;

function lossRows(
  source: RenderSource,
  p: ExportPresentation,
  labels: ExportLabels | null,
) {
  const { reviewed } = source;
  const uomOf = (sliceId: string) =>
    reviewed.slices.find((s) => s.sliceId === sliceId)?.uom ?? NO_VALUE;
  const candidates = reviewed.candidates.map((c) => [
    productOf(source, c.sliceId),
    word(lineSourceLabel('candidate')),
    word(kindLabel(c.kind)),
    word(stateLabel(c.state)),
    qty(c.effectiveQuantity ?? c.quantity, p),
    uomOf(c.sliceId),
    basisWords(c.basis),
    lineValue(
      reviewed.valuation,
      { source: 'candidate', id: c.lossLineId },
      p.digits,
    ),
    word(reasonText(labels, c)),
  ]);
  const own = reviewed.lines
    .filter((l) => OWN_QUANTITY_ACTIONS.has(l.action))
    .map((l) => [
      productOf(source, l.sliceId),
      word(lineSourceLabel(l.action)),
      word(kindLabel(l.kind)),
      word(stateLabel('in_force')),
      qty(l.quantity, p),
      l.uom ?? uomOf(l.sliceId),
      basisWords(l.basis),
      lineValue(reviewed.valuation, { source: 'line', id: l.id }, p.digits),
      word(reasonText(labels, l)),
    ]);
  return [...candidates, ...own];
}

/** Item 1.3: an auditor sees a SuperAdmin self-approval without querying the database. */
const SELF_APPROVED = 'Self-approved (SuperAdmin)';
const selfApprovalFact = (source: RenderSource): Array<[string, string]> =>
  source.selfApproved ? [['Approval', SELF_APPROVED]] : [];

/** One approved revision: heading, approval label, facts and its table (USD only: no exchange-rate note). */
export function sourceSection(
  type: ExportReportType,
  source: RenderSource,
  p: ExportPresentation,
  labels: ExportLabels | null = null,
): PdfSection {
  const f = formatOf(p);
  const rows =
    type === 'period_summary'
      ? summaryRows(source, p)
      : lossRows(source, p, labels);
  const unit = source.unitName ?? source.unitId;
  return {
    heading: `${unit} · ${plantRange(source.reviewed.utcStart, source.reviewed.utcEnd, f)}`,
    label: { text: 'Approved', tone: 'approved' },
    facts: [
      [
        'Revision',
        `${plantNumber(String(source.revision), 0, p.digits)} (${source.revisionId})`,
      ],
      ['Approved', plantDateTime(source.approvedAt, f)],
      ...selfApprovalFact(source),
      ['Approval snapshot', source.snapshotId],
      ['Calculation run', source.reviewed.run?.id ?? NO_VALUE],
      ['Loss value basis', basisText(source)],
    ],
    columns: PDF_COLUMNS[type],
    rows,
  };
}
