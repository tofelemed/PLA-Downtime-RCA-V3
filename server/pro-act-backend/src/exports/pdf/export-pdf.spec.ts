import {
  allText,
  candidate,
  LATIN,
  PERSIAN_FONT,
  PLANT,
  pdfJob as job,
  pdfSource as source,
} from '../../../test/fixtures/exports/pdf-export';
import { ExportJob } from '../entities/export-job.entity';
import { pdfDocumentOf } from './export-pdf';
import { PAGE_LINES, linesOf } from './pdf-layout';

describe('PDF export layout', () => {
  it('prints the cover, the approved section and its table on the plant clock in USD by default', () => {
    const { model, rowCount } = pdfDocumentOf(job(), [source()], LATIN);
    expect(model.pages).toHaveLength(1);
    const [page] = model.pages;
    expect(page.header).toEqual({
      title: 'Period summary · Bandar Imam',
      subtitle:
        '2026-10-12 00:00 – 2026-10-13 00:00 · Loss values: Contribution margin',
      status: 'APPROVED',
      tone: 'approved',
    });
    const text = allText(page.blocks);
    expect(text).toEqual(
      expect.arrayContaining([
        'Approved revisions only',
        'Asia/Tehran',
        'USD',
        'Approved',
      ]),
    );
    expect(text).toContain('Reactor 1 · 2026-10-12 06:00–14:00');
    expect(text).toContain('2026-10-13 00:30');
    expect(text).toEqual(
      expect.arrayContaining(['HDPE', '1,000.00', '850.13', '1,234.50 USD']),
    );
    expect(page.footer).toMatch(/^Page 1 of 1 · Export aaaaaaaa/);
    expect(rowCount).toBe(1);
    expect(model.info.createdAt.toISOString()).toBe('2026-10-13T06:00:00.000Z');
  });

  it('a job pinned in IRR before USD only (stored history) prints USD; the IRR total of the old snapshot is not printed', () => {
    const { model } = pdfDocumentOf(
      job({ presentation: { ...PLANT, currency: 'IRR' } as never }),
      [source()],
      LATIN,
    );
    const text = allText(model.pages[0].blocks);
    expect(text).toContain('1,234.50 USD');
    expect(text).toContain('USD');
    expect(text.join(' ')).not.toMatch(/IRR|51,234,568/);
  });

  it('a snapshot with an IRR total only prints "Not valued" in its value cell, never the IRR figure (as the CSV: unvalued, not_valued)', () => {
    const { model } = pdfDocumentOf(job(), [source({ usd: false })], LATIN);
    const tables = model.pages[0].blocks.filter((b) => b.kind === 'table');
    const row = tables.flatMap((t) => t.rows).find((r) => r[0] === 'HDPE');
    expect(row).toEqual([
      'HDPE',
      't',
      '1,000.00',
      '850.13',
      '149.88',
      '149.88',
      '0.00',
      'Not valued',
      'Good',
    ]);
    const text = allText(model.pages[0].blocks).join(' ');
    expect(text).not.toMatch(/IRR|51,234,568/);
  });

  it('no FX note: an old snapshot that counted provisional FX lines prints a plain approved value', () => {
    const { model } = pdfDocumentOf(
      job(),
      [source({ provisional: true })],
      LATIN,
    );
    const [page] = model.pages;
    expect(page.header.status).toBe('APPROVED');
    expect(page.header.tone).toBe('approved');
    const text = allText(page.blocks);
    expect(text).toContain('1,234.50 USD');
    expect(text.join(' ')).not.toMatch(/provisional|FX|\*|Exchange rates/i);
  });

  it('Marun E2E: names the valuation basis of the loss values', () => {
    const { model } = pdfDocumentOf(job(), [source()], LATIN);
    const blocks = model.pages[0].blocks;
    const facts = blocks.flatMap((b) => (b.kind === 'facts' ? b.rows : []));
    expect(facts).toEqual(
      expect.arrayContaining([
        ['Loss value basis', 'Contribution margin'],
        [
          'Loss value basis',
          'Contribution margin (valuation policy version 1)',
        ],
      ]),
    );
    expect(facts.map(([label]) => label)).not.toContain('Exchange rates');
    const economic = source();
    if (economic.reviewed.valuation)
      economic.reviewed.valuation.defaultView = 'economic_impact';
    const mixed = pdfDocumentOf(job(), [source(), economic], LATIN).model;
    expect(mixed.pages[0].header.subtitle).toContain(
      'Loss values: several bases (see each revision)',
    );
  });

  it('Marun G3: a named-revision export prints its selection, not a window; a line basis reads in words', () => {
    const named = job({
      reportType: 'loss_lines',
      filters: {
        from: null,
        to: null,
        unitIds: null,
        revisionIds: ['cccccccc-cccc-4ccc-8ccc-cccccccccccc'],
      },
    } as unknown as Partial<ExportJob>);
    const blocks = pdfDocumentOf(named, [source({ lines: 1 })], LATIN).model
      .pages[0].blocks;
    const facts = blocks.flatMap((b) => (b.kind === 'facts' ? b.rows : []));
    expect(facts).toContainEqual(['Selection', '1 named approved revision']);
    expect(facts.map(([label]) => label)).not.toContain('Window (plant time)');
    const text = allText(blocks);
    expect(text).toContain('Planning rate');
    expect(text).not.toContain('planning_rate');
  });

  it('uses the Persian calendar, and Persian digits only when the font has them', () => {
    const persian = job({
      presentation: { ...PLANT, calendar: 'persian', digits: 'persian' },
    });
    const latin = allText(
      pdfDocumentOf(persian, [source()], LATIN).model.pages[0].blocks,
    );
    expect(latin).toContain('Reactor 1 · 1405/07/20 06:00–14:00');
    const shaped = pdfDocumentOf(persian, [source()], PERSIAN_FONT).model;
    expect(allText(shaped.pages[0].blocks)).toContain(
      'Reactor 1 · ۱۴۰۵/۰۷/۲۰ ۰۶:۰۰–۱۴:۰۰',
    );
    expect(allText(shaped.pages[0].blocks)).toContain('۱٬۲۳۴٫۵۰ USD');
    expect(shaped.pages[0].footer).toMatch(/^Page ۱ of ۱/);
  });

  it('continues a long table on further pages under its heading, every page within the line budget', () => {
    const { model, rowCount } = pdfDocumentOf(
      job({ reportType: 'loss_lines' }),
      [source({ lines: 80 })],
      LATIN,
    );
    expect(rowCount).toBe(80);
    expect(model.pages.length).toBeGreaterThan(2);
    for (const page of model.pages) {
      expect(
        page.blocks.reduce((sum, b) => sum + linesOf(b), 0),
      ).toBeLessThanOrEqual(PAGE_LINES);
      expect(page.footer).toContain(`of ${model.pages.length}`);
    }
    expect(model.pages[1].blocks[0]).toEqual({
      kind: 'heading',
      text: 'Reactor 1 · 2026-10-12 06:00–14:00 (continued)',
    });
    const printed = model.pages
      .flatMap((p) => p.blocks)
      .filter((b) => b.kind === 'table')
      .reduce((n, b) => n + (b.kind === 'table' ? b.rows.length : 0), 0);
    expect(printed).toBe(80);
  });

  it('loss lines: labelled source, kind and state, and a reason column with the pinned code or the comment', () => {
    const coded = source({ lines: 1 });
    coded.reviewed.candidates.push(candidate('rc-1', '28'));
    const { model } = pdfDocumentOf(
      job({
        reportType: 'loss_lines',
        labels: {
          requestedByName: 'Sara',
          plantTimezone: 'Asia/Tehran',
          reasonCodes: {
            'rc-1': { code: 'MECH-GEARBOX', name: 'Gearbox failure' },
          },
        },
      }),
      [coded],
      LATIN,
    );
    const table = model.pages[0].blocks.find((b) => b.kind === 'table');
    expect(table?.kind === 'table' && table.columns.at(-1)?.label).toBe(
      'Reason',
    );
    const rows = table?.kind === 'table' ? table.rows : [];
    expect(rows[0].slice(1, 4)).toEqual([
      'Calculated',
      'Availability',
      'Accepted',
    ]);
    expect(rows[0].at(-1)).toBe('MECH-GEARBOX · Gearbox failure');
    expect(rows[1].slice(1, 4)).toEqual(['Manual', 'Availability', 'In force']);
    expect(rows[1].at(-1)).toBe('pump trip');
    expect(allText(model.pages[0].blocks)).toEqual(
      expect.arrayContaining(['Requested by', 'Sara']),
    );
  });

  it('QA re-test N9: an uncoded stop-caused line prints "Not coded" in the Reason column', () => {
    const uncoded = source();
    uncoded.reviewed.candidates.push(candidate(null, '14'));
    const { model } = pdfDocumentOf(
      job({ reportType: 'loss_lines' }),
      [uncoded],
      LATIN,
    );
    const table = model.pages[0].blocks.find((b) => b.kind === 'table');
    const rows = table?.kind === 'table' ? table.rows : [];
    expect(rows[0].at(-1)).toBe('Not coded');
  });

  it('says so when the window has no approved revisions', () => {
    const { model } = pdfDocumentOf(
      job({
        counts: {
          accepted: 0,
          processed: 0,
          quarantined: 0,
          rejected: 0,
          pending: 0,
        },
      }),
      [],
      LATIN,
    );
    expect(allText(model.pages[0].blocks)).toContain(
      'No approved revisions in this window.',
    );
  });

  it('refuses a PDF job without a pinned presentation', () => {
    expect(() => pdfDocumentOf(job({ presentation: null }), [], LATIN)).toThrow(
      'presentation',
    );
  });
});
