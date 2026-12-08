/**
 * Owner 2026-12-08 (superseding the BAG1-only decision of the same day): in HDPE-TRAIN only Extruder1 counts in the
 * plant total, since it owns the production account; POLY1, DRY1 and BAG1 are not counted. A new plant gets the setting
 * when the unit is created (catalogue `countsInPlantTotal`). An existing plant whose setting in force differs, now or at
 * commissioning, gets an effective-dated version from the commissioning instant (P5 review I7): Reza retires the
 * approved versions that start at or after commissioning (they would overlap it), Bahram drafts the new one, Reza
 * approves it and closes the version it supersedes. Runs after `line`; re-runnable.
 */
import { TIMES, UNIT } from './train-catalog';
import { LINE_UNITS } from './train-catalog-line';
import { TrainContext } from './train-context';

export interface PlantTotalVersion {
  id: string;
  countsInPlantTotal: boolean;
  state: string;
  effectiveFrom: string;
  effectiveTo: string | null;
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
  'Only Extruder1 (owns the production account) counts in the HDPE-TRAIN plant total; POLY1, DRY1 and BAG1 are not counted (owner 2026-12-08)';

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

export interface PlantTotalChange {
  /** approved versions starting at or after commissioning: the new open-ended version would overlap them */
  retireIds: string[];
  draft: PlantTotalDraft;
}

/** What makes the unit's setting hold from commissioning; null when it already does now and then. */
export function plantTotalChange(
  unitId: string,
  counts: boolean,
  versions: readonly PlantTotalVersion[],
  now: Date,
): PlantTotalChange | null {
  const from = new Date(TIMES.commissioningFrom);
  const holds = [from, now].every(
    (at) => inForceAt(versions, at)?.countsInPlantTotal === counts,
  );
  if (holds) return null;
  const retireIds = versions
    .filter(
      (v) =>
        v.state === 'approved' && Date.parse(v.effectiveFrom) >= from.getTime(),
    )
    .map((v) => v.id);
  return {
    retireIds,
    draft: {
      unitId,
      countsInPlantTotal: counts,
      reason: REASON,
      effectiveFrom: TIMES.commissioningFrom,
    },
  };
}

async function ensureUnitSetting(
  ctx: TrainContext,
  unit: UnitRow,
  counts: boolean,
): Promise<void> {
  const versions = await ctx
    .as('bahram')
    .listAll<PlantTotalVersion>('/v2/unit-plant-total-versions', {
      unitId: unit.id,
    });
  const change = plantTotalChange(unit.id, counts, versions, new Date());
  if (!change) {
    ctx.tally.kept('plant total settings');
    return;
  }
  ctx.tally.created('plant total settings');
  if (ctx.dryRun) return;
  for (const id of change.retireIds)
    await ctx
      .as('reza')
      .post(
        `/v2/unit-plant-total-versions/${id}/retire`,
        {},
        `retire plant total ${unit.code} ${id}`,
      );
  const created = await ctx
    .as('bahram')
    .post<PlantTotalVersion>(
      '/v2/unit-plant-total-versions',
      change.draft,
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
