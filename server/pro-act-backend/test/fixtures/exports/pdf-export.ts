import { ExportJob } from '../../../src/exports/entities/export-job.entity';
import { RenderSource, reviewedOf } from '../../../src/exports/export-report';
import { PdfFonts } from '../../../src/exports/pdf/pdf-fonts';
import {
  ExportPresentation,
  PdfBlock,
} from '../../../src/exports/pdf/pdf-model';

/** Shared builders of the PDF export specs (`export-pdf.spec.ts`, `pdf-draw.spec.ts`). */
export const PDF_SLICE = '11111111-1111-4111-8111-111111111111';

export const LATIN: PdfFonts = {
  regular: 'Helvetica',
  bold: 'Helvetica-Bold',
  unicode: false,
};

export const PERSIAN_FONT: PdfFonts = {
  regular: '/fonts/v.ttf',
  bold: '/fonts/v.ttf',
  unicode: true,
};

export const PLANT: ExportPresentation = {
  plantName: 'Bandar Imam',
  timezone: 'Asia/Tehran',
  calendar: 'gregorian',
  digits: 'latin',
  currency: 'USD',
};

/** An accepted availability candidate caused by a stop, with or without a reason code. */
export const candidate = (reasonCodeId: string | null, quantity: string) => ({
  lossLineId: `cand-${quantity}`,
  autoKey: quantity,
  sliceId: PDF_SLICE,
  kind: 'availability',
  quantity,
  basis: 'planning_rate',
  reasonCodeId,
  impactCodeId: null,
  causeEventId: 'event-1',
  state: 'accepted',
  effectiveQuantity: quantity,
});

export function pdfJob(overrides: Partial<ExportJob> = {}): ExportJob {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    reportType: 'period_summary',
    format: 'pdf',
    revisionSelector: 'published',
    filters: {
      from: '2026-10-11T20:30:00.000Z',
      to: '2026-10-12T20:30:00.000Z',
      unitIds: null,
      revisionIds: null,
    },
    presentation: PLANT,
    requestedBy: 'user-1',
    createdAt: new Date('2026-10-13T06:00:00.000Z'),
    counts: {
      accepted: 1,
      processed: 0,
      quarantined: 0,
      rejected: 0,
      pending: 1,
    },
    ...overrides,
  } as ExportJob;
}

/**
 * The slice totals of the approval snapshot. Snapshots approved before USD only list IRR first; the
 * stored snapshot is hash-protected, so the fixture keeps that shape and the exports filter it.
 */
function sliceTotals(options: { provisional?: boolean; usd?: boolean }) {
  const currencies = options.usd === false ? ['IRR'] : ['IRR', 'USD'];
  return currencies.map((currency) => ({
    sliceId: PDF_SLICE,
    view: 'contribution_margin',
    currency,
    amount: currency === 'USD' ? '1234.5' : '51234567.5',
    nativeAmount: '1',
    status: 'valued',
    reasons: options.provisional ? ['fx_rate_provisional'] : [],
    unvaluedQuantity: '0',
    unvaluedSeconds: '0',
    valuedLines: 1,
    unvaluedLines: 0,
    fxMissingLines: 0,
    fxProvisionalLines: options.provisional ? 1 : 0,
    fxRateIds: [],
  }));
}

const manualLines = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `manual-${i}`,
    action: 'manual',
    autoKey: null,
    sliceId: PDF_SLICE,
    kind: 'availability',
    quantity: '1.005',
    uom: 't',
    basis: 'planning_rate',
    reasonCodeId: null,
    impactCodeId: null,
    reason: 'pump trip',
  }));

const SLICE_ROW = {
  sliceId: PDF_SLICE,
  uom: 't',
  target: '1000',
  actual: '850.125',
  gap: '149.875',
  attributed: '149.875',
  toleranceAdjustment: '0',
  residual: '0',
  overAccounted: null,
  overproduction: null,
  flags: [],
};

export function pdfSource(
  options: { provisional?: boolean; usd?: boolean; lines?: number } = {},
): RenderSource {
  return {
    periodId: 'period-1',
    unitId: 'unit-1',
    unitName: 'Reactor 1',
    revisionId: 'revision-1',
    revision: 2,
    snapshotId: 'snapshot-1',
    approvedAt: '2026-10-12T21:00:00.000Z',
    sliceProducts: { [PDF_SLICE]: { productId: 'p-1', productName: 'HDPE' } },
    selfApproved: false,
    reviewed: reviewedOf({
      reviewed: {
        utcStart: '2026-10-12T02:30:00.000Z',
        utcEnd: '2026-10-12T10:30:00.000Z',
        run: { id: 'run-1' },
        actuals: [
          { sliceId: PDF_SLICE, qualityState: 'good', coverageRatio: '1' },
        ],
        slices: [SLICE_ROW],
        candidates: [],
        lines: manualLines(options.lines ?? 0),
        valuation: {
          engineVersion: '1',
          policyId: 'pol',
          policyVersion: 1,
          approved: true,
          defaultView: 'contribution_margin',
          currencies: ['IRR', 'USD'],
          timeBasisRule: 'r',
          fxPolicy: 'snapshot',
          lines: [],
          slices: sliceTotals(options),
        },
      },
    }),
  };
}

export const allText = (blocks: PdfBlock[]) =>
  blocks.flatMap((b) => {
    if (b.kind === 'facts') return b.rows.flatMap(([k, v]) => [k, v]);
    if (b.kind === 'table')
      return [...b.columns.map((c) => c.label), ...b.rows.flat()];
    return [b.text];
  });
