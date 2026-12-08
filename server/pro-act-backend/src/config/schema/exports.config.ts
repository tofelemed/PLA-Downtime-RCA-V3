import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { EnvInt } from './env-parsers';

/** Report exports (plan 2.9), PDF rendering and report windows. */
export class ExportsConfig {
  /** private folder shared by API and worker, never under the public uploads folder */
  @IsString()
  EXPORT_STORAGE_DIR = './storage/exports';

  @EnvInt()
  @IsInt()
  @Min(1)
  EXPORT_TTL_HOURS = 168;

  @EnvInt()
  @IsInt()
  @Min(1)
  EXPORT_PAGE_SIZE = 200;

  @EnvInt()
  @IsInt()
  @Min(1)
  EXPORT_PDF_MAX_SOURCES = 500;

  @EnvInt()
  @IsInt()
  @Min(1)
  EXPORT_MAX_SOURCES = 50_000;

  @EnvInt()
  @IsInt()
  @Min(1)
  EXPORT_MAX_WINDOW_DAYS = 400;

  @EnvInt()
  @IsInt()
  @Min(1)
  EXPORT_JOB_LEASE_SECONDS = 300;

  @EnvInt()
  @IsInt()
  @Min(1)
  EXPORT_JOB_MAX_ATTEMPTS = 3;

  /** Unicode TTF for PDFs; null = built-in Helvetica (Latin only) */
  @IsOptional()
  @IsString()
  EXPORT_PDF_FONT: string | null = null;

  /** bold TTF; null = EXPORT_PDF_FONT */
  @IsOptional()
  @IsString()
  EXPORT_PDF_FONT_BOLD: string | null = null;

  /** report logo image; null = no logo (the configured branding logo still comes first) */
  @IsOptional()
  @IsString()
  REPORT_LOGO_PATH: string | null = null;

  /** longest window one report request may cover */
  @EnvInt()
  @IsInt()
  @Min(1)
  REPORT_MAX_WINDOW_DAYS = 400;
}
