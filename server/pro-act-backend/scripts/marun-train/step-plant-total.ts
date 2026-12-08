/**
 * Owner 2026-12-08: in HDPE-TRAIN only BAG1 (saleable product) counts in the plant total; Extruder1, POLY1 and DRY1
 * feed it and are not counted. A new plant gets the setting when the unit is created (catalogue `countsInPlantTotal`).
 * An existing plant whose setting in force differs, now or at commissioning, gets an effective-dated version from the
 * commissioning instant (P5 review I7): Bahram drafts it, Reza approves it and closes the version it supersedes.
 * Runs after `line`; re-runnable.
 */
import { TIMES, UNIT } from './train-catalog';
import { LINE_UNITS } from './train-catalog-line';
import { TrainContext } from './train-context';

export interface PlantTotalVersion {
  countsInPlantTotal: boolean;
  state: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}

interface VersionRow extends PlantTotalVersion {
  id: string;
}

interface UnitRow {
  id: string;
  code: string;
}

export interface PlantTotalDraft {
  unitId: string;
  countsInPlantTotal: boolean;
  reason: string;
  effectiveFrom: string;
}

const REASON =
  'Only BAG1 (saleable product) counts in the HDPE-TRAIN plant total; units feeding it are not counted (owner 2026-12-08)';

function inForceAt(
  versions: readonly PlantTotalVersion[],
  at: Date,
): PlantTotalVersion | undefined {
  const ms = at.getTime();
  return versions.find(
    (v) =>
      v.state === 'approved' &&
      Date.parse(v.effectiveFrom) <= ms &&
      (v.effectiveTo === null || ms < Date.parse(v.effectiveTo)),
  );
}

/** The version to draft so the unit's setting holds from commissioning; null when it already does now and then. */
export function plantTotalDraft(
  unitId: string,
  counts: boolean,
  versions: readonly PlantTotalVersion[],
  now: Date,
): PlantTotalDraft | null {
  const instants = [new Date(TIMES.commissioningFrom), now];
  const holds = instants.every(
    (at) => inForceAt(versions, at)?.countsInPlantTotal === counts,
  );
  if (holds) return null;
  return {
    unitId,
    countsInPlantTotal: counts,
    reason: REASON,
    effectiveFrom: TIMES.commissioningFrom,
  };
}

async function ensureUnitSetting(
  ctx: TrainContext,
  unit: UnitRow,
  counts: boolean,
): Promise<void> {
  const versions = await ctx
    .as('bahram')
    .listAll<VersionRow>('/v2/unit-plant-total-versions', { unitId: unit.id });
  const draft = plantTotalDraft(unit.id, counts, versions, new Date());
  if (!draft) {
    ctx.tally.kept('plant total settings');
    return;
  }
  ctx.tally.created('plant total settings');
  if (ctx.dryRun) return;
  const created = await ctx
    .as('bahram')
    .post<VersionRow>(
      '/v2/unit-plant-total-versions',
      draft,
      `plant total ${unit.code}`,
    );
  await ctx
    .as('reza')
    .post(
      `/v2/unit-plant-total-versions/${created.id}/approve`,
      { supersede: true },
      `approve plant total ${unit.code}`,
    );
}

export async function seedPlantTotals(ctx: TrainContext): Promise<void> {
  const units = await ctx.as('bahram').listAll<UnitRow>('/v2/units');
  for (const spec of [UNIT, ...LINE_UNITS]) {
    const unit = units.find((u) => u.code === spec.code);
    if (unit) await ensureUnitSetting(ctx, unit, spec.countsInPlantTotal);
  }
}
