/**
 * P4 4.11a: what the test-weeks driver reads from the plant before it writes: the line's units, equipment, reason
 * codes and the HD5502 product, plus the events of the window. Everything through the public API.
 */
import { UNIT } from '../train-catalog';
import { TrainContext } from '../train-context';
import { WINDOW } from './schedule';

interface CodeRow {
  id: string;
  code: string;
}

export interface WeekIds {
  /** unit code → id */
  units: Map<string, string>;
  /** equipment code → id */
  assets: Map<string, string>;
  /** reason code → id */
  reasons: Map<string, string>;
  productId: string;
}

export interface WeekEvent {
  id: string;
  eventId: string | null;
  unitId: string;
  assetId: string | null;
  startTime: string;
  endTime: string | null;
  productionDate: string | null;
  shiftName: string | null;
  reasonCodeId: string | null;
  quantity: string | null;
  rowVersion: number;
  classification: { physicalType: string };
  verification: { verifiedAt: string | null };
  /** the PLA's declared figures; `sourceStatus` is DETECTED (revision 1) or CONFIRMED (revision 2) */
  declaredFigures?: { sourceStatus: string | null } | null;
}

export interface Week {
  ctx: TrainContext;
  ids: WeekIds;
}

const byCode = (rows: readonly CodeRow[]) =>
  new Map(rows.map((row) => [row.code, row.id]));

function required(
  map: Map<string, string>,
  code: string,
  what: string,
): string {
  const id = map.get(code);
  if (!id)
    throw new Error(
      `${what} ${code} is missing: run db:seed-marun-train first`,
    );
  return id;
}

export async function resolveIds(ctx: TrainContext): Promise<WeekIds> {
  const admin = ctx.admin();
  const [units, assets, reasons, products] = await Promise.all([
    admin.listAll<CodeRow>('/v2/units'),
    admin.listAll<CodeRow>('/v2/assets'),
    admin.listAll<CodeRow>('/v2/reason-codes'),
    admin.listAll<CodeRow>('/v2/products'),
  ]);
  const ids: WeekIds = {
    units: byCode(units),
    assets: byCode(assets),
    reasons: byCode(reasons),
    productId: required(byCode(products), 'HD5502', 'product'),
  };
  for (const code of [UNIT.code, 'POLY1', 'DRY1', 'BAG1'])
    required(ids.units, code, 'unit');
  return ids;
}

export const unitId = (week: Week, code: string) =>
  required(week.ids.units, code, 'unit');
export const reasonId = (week: Week, code: string) =>
  required(week.ids.reasons, code, 'reason code');
export const assetId = (week: Week, code: string) =>
  required(week.ids.assets, code, 'equipment');

/** The events of one unit in the test window (any source). */
export function windowEvents(
  week: Week,
  unitCode: string,
): Promise<WeekEvent[]> {
  return week.ctx.admin().listAll<WeekEvent>('/v2/production-events', {
    unitIds: unitId(week, unitCode),
    from: WINDOW.from,
    to: WINDOW.to,
  });
}

/** The intake stores a gateway `event_id` behind its feed prefix (`pla:` / `downtime:`, gateway-ids.ts). */
export function isSourceId(stored: string | null, eventId: string): boolean {
  if (stored === null) return false;
  return (
    stored === eventId || stored.slice(stored.indexOf(':') + 1) === eventId
  );
}

/** The event with the gateway's `event_id`, or undefined when it has not arrived. */
export function bySourceId<T extends WeekEvent>(
  events: readonly T[],
  eventId: string,
): T | undefined {
  return events.find((event) => isSourceId(event.eventId, eventId));
}
