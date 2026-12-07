/**
 * The unit the demo feed reports on: an existing one (`--unit`, a unit coded like the simulated equipment, or the demo
 * unit of an earlier run) or a demo unit created through the units API. Contract 1.0 messages name it by its code
 * (`unit_code`), so no placement rule is needed.
 */
import { DEMO_UNIT, SIM_EQUIPMENT } from './demo-mqtt-plan';
import {
  createUnlessDryRun,
  Outcome,
  report,
  sameText,
  SeedContext,
} from './seed-support';

interface UnitRow {
  id: string;
  code: string;
  name: string;
}

export interface UnitChoice {
  /** null only in a dry run that would create the unit */
  id: string | null;
  code: string;
  outcome: Outcome;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function keep(ctx: SeedContext, unit: UnitRow, note: string): UnitChoice {
  const outcome = report(ctx, {
    what: `unit ${unit.code} "${unit.name}"`,
    status: 'kept',
    id: unit.id,
    note,
  });
  return { id: unit.id, code: unit.code, outcome };
}

/**
 * `--unit <uuid|code>` must exist; otherwise a unit coded like the simulator's `--unit` (`Extruder1`)
 * or the demo unit of an earlier run is reused, and failing both the demo unit is created.
 */
export async function ensureUnit(
  ctx: SeedContext,
  requested: string | null,
): Promise<UnitChoice> {
  const units = await ctx.client.listAll<UnitRow>('/api/v2/units');
  if (requested) {
    const unit = units.find(
      (row) =>
        (UUID.test(requested) && row.id === requested) ||
        sameText(row.code, requested),
    );
    if (!unit) {
      throw new Error(`--unit ${requested}: no such unit in the tenant`);
    }
    return keep(ctx, unit, 'given by --unit');
  }
  const existing =
    units.find((row) => sameText(row.code, SIM_EQUIPMENT.unit)) ??
    units.find((row) => sameText(row.code, DEMO_UNIT.code));
  if (existing) return keep(ctx, existing, 'matches the simulated equipment');
  const outcome = await createUnlessDryRun(
    ctx,
    `unit ${DEMO_UNIT.code} "${DEMO_UNIT.name}"`,
    () => createDemoUnit(ctx),
  );
  return { id: outcome.id, code: DEMO_UNIT.code, outcome };
}

/** The v1 units API is the only unit writer; the tenant id in the body must be the seeded tenant. */
async function createDemoUnit(ctx: SeedContext): Promise<{ id: string }> {
  const { body } = await ctx.client.write<UnitRow>('POST', '/api/units', {
    ...DEMO_UNIT,
    tenantId: ctx.tenantId,
  });
  return { id: body.id };
}
