import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  REPORTING_CURRENCIES,
  REPORTING_CURRENCY,
  ReportingCurrency,
} from '../../../domain/valuation/reporting-currency';

export const REPORT_EXPORT_FORMATS = ['pdf', 'xlsx'] as const;
export type ReportExportFormat = (typeof REPORT_EXPORT_FORMATS)[number];

/** `POST /reports/{kind}/export` body: the file format and the currency money is printed in. */
export class ReportExportBodyDto {
  @ApiProperty({
    enum: REPORT_EXPORT_FORMATS,
    description:
      '`pdf`: a designed report (logo, title, KPIs, tables) on the plant calendar; `xlsx`: a workbook, a sheet per table',
  })
  @IsIn(REPORT_EXPORT_FORMATS)
  format: ReportExportFormat = 'pdf';

  @ApiPropertyOptional({
    enum: REPORTING_CURRENCIES,
    description: `Money is printed in USD only (owner decision 9): the only accepted value and the default (${REPORTING_CURRENCY})`,
  })
  @IsOptional()
  @IsIn(REPORTING_CURRENCIES)
  currency?: ReportingCurrency;
}
