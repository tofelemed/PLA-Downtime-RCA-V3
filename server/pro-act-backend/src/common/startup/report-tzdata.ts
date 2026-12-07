import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { tzdataProblems } from '../../domain/calendar/tzdata-check';

const ZONES_IN_USE_SQL = `SELECT DISTINCT "timezone" FROM "tenants" WHERE "timezone" IS NOT NULL`;

/**
 * Logs stale ICU time-zone data and plant zones it does not know, once Nest has started (A11: the zones in
 * use come from the database). The process keeps running so the API stays reachable; a failed read is logged.
 */
export async function reportTzdataProblems(
  dataSource: DataSource,
): Promise<void> {
  const logger = new Logger('TimeZoneData');
  try {
    const rows =
      await dataSource.query<Array<{ timezone: string }>>(ZONES_IN_USE_SQL);
    const zones = rows.map((row) => row.timezone);
    for (const problem of tzdataProblems(zones)) logger.error(problem);
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.error(`could not read the plant time zones: ${reason}`);
  }
}
