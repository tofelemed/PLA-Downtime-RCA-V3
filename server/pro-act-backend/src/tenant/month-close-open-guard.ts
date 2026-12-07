import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';

/**
 * A plant's month calendar names its close months: a stored month close keeps its calendar and dates, so
 * changing `calendarSystem` while a close is under way would leave two month calendars in flight. The change
 * is refused with 409 MONTH_CLOSE_OPEN while any `month_closes` row of the plant is not `locked` (1.9 review
 * fix); `details.months` lists their keys, oldest first.
 */
export async function assertNoOpenMonthClose(
  manager: EntityManager,
  tenantId: string,
): Promise<void> {
  const rows: Array<{ month_key: string }> = await manager.query(
    `SELECT mc."month_key" FROM "month_closes" mc
      WHERE mc."tenant_id" = $1 AND mc."state" <> 'locked'
      ORDER BY mc."first_date"`,
    [tenantId],
  );
  if (!rows.length) return;
  const months = rows.map((row) => row.month_key);
  throw new ConflictException({
    code: 'MONTH_CLOSE_OPEN',
    message: `The month calendar cannot change while a month close is open (${months.join(', ')}). Lock those months first.`,
    details: { months },
  });
}
