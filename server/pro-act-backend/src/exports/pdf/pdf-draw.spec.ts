import {
  LATIN,
  pdfJob as job,
  pdfSource as source,
} from '../../../test/fixtures/exports/pdf-export';
import { ExportPdfWriter, pdfDocumentOf } from './export-pdf';
import { drawDocument } from './pdf-draw';
import { latinOnly, resolvePdfFonts } from './pdf-fonts';
import { PAGE_LINES, linesOf } from './pdf-layout';
import { PdfInfo, PdfSink, PdfSurface, PdfTextStyle } from './pdf-surface';

class FakeSurface implements PdfSurface {
  pages = 0;
  readonly texts: Array<{
    text: string;
    y: number;
    style: PdfTextStyle;
    page: number;
  }> = [];
  ended = false;
  addPage() {
    this.pages += 1;
  }
  text(text: string, _x: number, y: number, style: PdfTextStyle) {
    this.texts.push({ text, y, style, page: this.pages });
  }
  rule() {
    /* lines are not asserted */
  }
  end() {
    this.ended = true;
    return Promise.resolve();
  }
}

describe('PDF drawing', () => {
  it('draws every page with its header, status colour and footer inside the page', async () => {
    const sources = Array.from({ length: 6 }, () => source());
    const { model } = pdfDocumentOf(job(), sources, LATIN);
    expect(model.pages.length).toBeGreaterThan(1);
    const surface = new FakeSurface();
    await drawDocument(model, surface);
    expect(surface.pages).toBe(model.pages.length);
    expect(surface.ended).toBe(true);
    const status = surface.texts.filter((t) => t.text === 'APPROVED');
    expect(status).toHaveLength(model.pages.length);
    expect(status[0].style.color).toBe('#166534');
    expect(Math.max(...surface.texts.map((t) => t.y))).toBeLessThan(595 - 20);
  });

  it('QA re-test N4: a long reason wraps inside its row and the next row starts below it', async () => {
    const long = source({ lines: 2 });
    long.reviewed.lines[0].reason =
      'MECH-GEARBOX · Gearbox failure — bearing seized on the main drive after the restart';
    long.reviewed.lines[1].reason = 'SPEED-LOSS · Reduced extrusion rate';
    const { model } = pdfDocumentOf(
      job({ reportType: 'loss_lines' }),
      [long],
      LATIN,
    );
    const surface = new FakeSurface();
    await drawDocument(model, surface);
    const firstLine = surface.texts.find((t) => t.text.startsWith('MECH'));
    const second = surface.texts.find((t) => t.text.startsWith('SPEED'));
    const firstRowLines = surface.texts.filter(
      (t) => t.y >= (firstLine?.y ?? 0) && t.y < (second?.y ?? 0),
    );
    expect(firstLine && second).toBeTruthy();
    const reasonLines = firstRowLines.filter(
      (t) => t.style.width === firstLine?.style.width,
    );
    expect(reasonLines.length).toBeGreaterThan(1);
    const lastOfFirst = Math.max(...reasonLines.map((t) => t.y));
    expect(second?.y ?? 0).toBeGreaterThan(lastOfFirst);
    for (const page of model.pages) {
      expect(
        page.blocks.reduce((sum, b) => sum + linesOf(b), 0),
      ).toBeLessThanOrEqual(PAGE_LINES);
    }
  });

  it('the writer hands the info to the surface factory and returns the printed rows', async () => {
    const writer = new ExportPdfWriter();
    const surface = new FakeSurface();
    let received: PdfInfo | null = null;
    writer.fonts = () => LATIN;
    writer.surfaces = (_sink: PdfSink, info: PdfInfo) => {
      received = info;
      return Promise.resolve(surface);
    };
    const rows = await writer.write(job(), [source()], {
      write: () => Promise.resolve(),
    });
    expect(rows).toBe(1);
    expect(received).toEqual({
      title: 'Period summary · Bandar Imam',
      subject:
        '2026-10-12 00:00 – 2026-10-13 00:00 · Loss values: Contribution margin',
      createdAt: new Date('2026-10-13T06:00:00.000Z'),
    });
  });
});

describe('PDF fonts', () => {
  it('uses Helvetica unless a Persian-capable font is configured', () => {
    expect(
      resolvePdfFonts({ EXPORT_PDF_FONT: null, EXPORT_PDF_FONT_BOLD: null }),
    ).toEqual(LATIN);
    expect(
      resolvePdfFonts({
        EXPORT_PDF_FONT: '/f/r.ttf',
        EXPORT_PDF_FONT_BOLD: '/f/b.ttf',
      }),
    ).toEqual({ regular: '/f/r.ttf', bold: '/f/b.ttf', unicode: true });
    expect(
      resolvePdfFonts({
        EXPORT_PDF_FONT: '/f/r.ttf',
        EXPORT_PDF_FONT_BOLD: null,
      }),
    ).toEqual({ regular: '/f/r.ttf', bold: '/f/r.ttf', unicode: true });
  });

  it('replaces what Helvetica cannot draw', () => {
    expect(latinOnly('Reactor – 1 · ok')).toBe('Reactor – 1 · ok');
    expect(latinOnly('واحد 1')).toBe('???? 1');
  });
});
