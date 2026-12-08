import { existsSync, readFileSync } from 'fs';
import { AppConfig, appConfig } from '../../config/app-config';
import { BRANDING_DEFAULTS } from '../../v2/administration/branding/branding-stored';
import { latinOnly, PdfFonts } from '../pdf/pdf-fonts';

/** The part of pdfkit's `PDFDocument` the report renderer uses (pdfkit ships no types of its own). */
export interface ReportPdfDoc {
  registerFont(name: string, src: string): ReportPdfDoc;
  addPage(options?: Record<string, unknown>): ReportPdfDoc;
  font(name: string): ReportPdfDoc;
  fontSize(size: number): ReportPdfDoc;
  fillColor(color: string): ReportPdfDoc;
  strokeColor(color: string): ReportPdfDoc;
  lineWidth(width: number): ReportPdfDoc;
  rect(x: number, y: number, w: number, h: number): ReportPdfDoc;
  roundedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): ReportPdfDoc;
  fill(color?: string): ReportPdfDoc;
  stroke(): ReportPdfDoc;
  moveTo(x: number, y: number): ReportPdfDoc;
  lineTo(x: number, y: number): ReportPdfDoc;
  image(
    src: Buffer,
    x: number,
    y: number,
    options: Record<string, unknown>,
  ): ReportPdfDoc;
  text(
    text: string,
    x: number,
    y: number,
    options?: Record<string, unknown>,
  ): ReportPdfDoc;
  widthOfString(text: string): number;
  heightOfString(text: string, options?: Record<string, unknown>): number;
  bufferedPageRange(): { start: number; count: number };
  switchToPage(index: number): ReportPdfDoc;
  flushPages(): void;
  on(event: 'data', listener: (chunk: Buffer) => void): ReportPdfDoc;
  on(event: 'end', listener: () => void): ReportPdfDoc;
  end(): void;
  page: { width: number; height: number };
}

type DocConstructor = new (options: Record<string, unknown>) => ReportPdfDoc;

/** The module name in a variable, so the build does not need pdfkit's types (it has none). */
const PDFKIT_MODULE = 'pdfkit';

export async function loadReportPdfKit(): Promise<DocConstructor> {
  const loaded: unknown = await import(PDFKIT_MODULE);
  const candidate =
    typeof loaded === 'function'
      ? loaded
      : (loaded as { default?: unknown } | null)?.default;
  if (typeof candidate !== 'function') {
    throw new Error('pdfkit is not installed or exports no constructor');
  }
  return candidate as DocConstructor;
}

/**
 * The report colours while no branding is stored: the default branding's primary (`navy`: title, band, table
 * header) and secondary (`red`: rules) colours, and the neutral greys of the tables. `themeOf` replaces `navy`
 * and `red` with the configured primary and secondary colours.
 */
export const THEME = {
  navy: BRANDING_DEFAULTS.primaryColor,
  red: BRANDING_DEFAULTS.secondaryColor,
  ink: '#111827',
  muted: '#6B7280',
  rule: '#D1D5DB',
  zebra: '#F3F4F6',
  tile: '#EEF2FF',
  stamp: '#B91C1C',
} as const;

export type ReportTheme = { readonly [K in keyof typeof THEME]: string };

/** The report colours of an export: its pinned branding's, else the default branding's (`THEME`). */
export function themeOf(
  brand: { primaryColor: string; secondaryColor: string } | null | undefined,
): ReportTheme {
  return brand
    ? { ...THEME, navy: brand.primaryColor, red: brand.secondaryColor }
    : THEME;
}

/** The product name printed on an export (its pinned branding's, else the default name). */
export function productNameOf(
  brand: { appName: string } | null | undefined,
): string {
  return brand?.appName ?? 'Traverse Forge';
}

/** A4 landscape in points, and the margins of the page body. */
export const PAGE = {
  width: 842,
  height: 595,
  margin: 36,
  headerBottom: 92,
  footerTop: 565,
} as const;

/**
 * The fallback report logo, used when the configured branding has none (`brandLogoOf`): the image at
 * `REPORT_LOGO_PATH`; none when it is unset or the file is missing (the header then shows the plant name alone).
 * The product ships no logo of its own (P8 D-P8-8).
 */
export function reportLogo(
  config: Pick<AppConfig, 'REPORT_LOGO_PATH'> = appConfig(),
): Buffer | null {
  const path = config.REPORT_LOGO_PATH;
  return path && existsSync(path) ? readFileSync(path) : null;
}

/** Text the chosen fonts can draw (built-in Helvetica: Latin only — a minus sign becomes a hyphen, anything else `?`). */
export const drawable = (fonts: PdfFonts) => (text: string) =>
  fonts.unicode ? text : latinOnly(text.replace(/−/g, '-'));

/** The largest font size from `max` down to `min` at which `text` fits `width` (the size is left set). */
export function shrinkToFit(
  doc: ReportPdfDoc,
  text: string,
  width: number,
  sizes: { max: number; min: number },
): void {
  let size = sizes.max;
  doc.fontSize(size);
  while (size > sizes.min && doc.widthOfString(text) > width) {
    size -= 0.5;
    doc.fontSize(size);
  }
}

/** Cuts `text` with an ellipsis so it fits `width` at the current font and size. */
export function fitText(
  doc: ReportPdfDoc,
  text: string,
  width: number,
): string {
  if (doc.widthOfString(text) <= width) return text;
  let cut = text;
  while (cut.length > 1 && doc.widthOfString(`${cut}…`) > width)
    cut = cut.slice(0, -1);
  return `${cut}…`;
}
