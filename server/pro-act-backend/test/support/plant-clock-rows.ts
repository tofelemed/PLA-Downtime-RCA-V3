/**
 * Answers for the two statements of `loadPlantClock` in unit specs that mock `manager.query`: HDPE-TRAIN's
 * plant row (Asia/Tehran, Persian months, Saturday weeks, Thursday–Friday weekend) and one published site
 * calendar from 06:00. Returns null for any other statement, so the spec answers it itself.
 */
export function hdpeClockRows(sql: string): unknown[] | null {
  if (
    sql.includes(
      '"week_start", "weekend_days", "calendar_system" FROM "tenants"',
    )
  ) {
    return [
      {
        timezone: 'Asia/Tehran',
        week_start: 'saturday',
        weekend_days: [4, 5],
        calendar_system: 'persian',
      },
    ];
  }
  if (sql.includes('FROM "calendar_versions" v')) {
    return [
      {
        id: 'cv-hdpe-1',
        version: 1,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        dayStart: '06:00',
      },
    ];
  }
  return null;
}
