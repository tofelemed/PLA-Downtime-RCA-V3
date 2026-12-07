import { EntityManager } from 'typeorm';

/** Only `Date` is faked: timers stay real for the HTTP client and the database pool. */
export const REAL_TIMERS = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;

/**
 * A legacy (T06) unit calendar, stored before Task 1.5: N1 00–08, N2 08–16, N3 16–24 with a 06:00 day start.
 * N1 of an operational date runs 00:00–08:00 on the next calendar day, across the plant's 06:00 day start; a
 * stored version keeps generating (A04), though no new version may be written this way.
 */
export const LEGACY_T06_SHIFTS = [
  { name: 'N1', startLocal: '00:00', endLocal: '08:00' },
  { name: 'N2', startLocal: '08:00', endLocal: '16:00' },
  { name: 'N3', startLocal: '16:00', endLocal: '00:00' },
];

/** Stores a published legacy (T06) unit calendar in Asia/Tehran, as rows written before Task 1.5 hold. */
export async function storeLegacyUnitCalendar(
  manager: EntityManager,
  site: { tenantId: string; id: string },
  unitId: string,
  effectiveFrom: string,
): Promise<void> {
  await manager.query(
    `INSERT INTO calendar_versions (tenant_id, row_version, site_id, unit_id, version, state, timezone,
       operational_day_start, shift_templates, effective_from, published_at)
     VALUES ($1, 1, $2, $3, 1, 'published', 'Asia/Tehran', '06:00', $4::jsonb, $5::date, now())`,
    [
      site.tenantId,
      site.id,
      unitId,
      JSON.stringify(LEGACY_T06_SHIFTS),
      effectiveFrom,
    ],
  );
}

/**
 * Stores a published, open-ended unit daily calendar as the day-grain switch wrote it before Task 1.5 (one 24 h
 * "Day" shift from `dayStart`, the switch's marker), e.g. HDPE-TRAIN's Extruder1 v2 at 00:00 under a 06:00 site.
 */
export async function storeMarkedDailyCalendar(
  manager: EntityManager,
  site: { tenantId: string; id: string },
  unitId: string,
  start: { effectiveFrom: string; dayStart: string },
): Promise<string> {
  const day = [
    { name: 'Day', startLocal: start.dayStart, endLocal: start.dayStart },
  ];
  const [row] = await manager.query<Array<{ id: string }>>(
    `INSERT INTO calendar_versions (tenant_id, row_version, site_id, unit_id, version, state, timezone,
       operational_day_start, shift_templates, effective_from, published_at, republish_reason)
     VALUES ($1, 1, $2, $3, 1, 'published', 'Asia/Tehran', $4, $5::jsonb, $6::date, now(),
             'loss_accounting daily calendar') RETURNING id`,
    [
      site.tenantId,
      site.id,
      unitId,
      start.dayStart,
      JSON.stringify(day),
      start.effectiveFrom,
    ],
  );
  return row.id;
}
