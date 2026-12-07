/**
 * P4 4.11a: the full HDPE line around Extruder1 (`train-catalog-line.ts`), authored by the master-data administrator
 * (Bahram): units POLY1, DRY1, BAG1, the line equipment, the reason codes of the stop story and two RCA causes; the
 * feed routes POLY1 → DRY1 → Extruder1 → BAG1 are approved by Reza. Runs after `master-data`; re-runnable.
 */
import { TIMES } from './train-catalog';
import {
  LINE_ASSETS,
  LINE_RCA_CAUSES,
  LINE_REASONS,
  LINE_ROUTES,
  LINE_UNITS,
} from './train-catalog-line';
import { TrainContext } from './train-context';

interface Row {
  id: string;
  code: string;
}

interface RouteRow {
  id: string;
  fromUnitId: string;
  toUnitId: string;
  state: string;
}

/** Unit code → id after creating the missing line units. */
async function ensureUnits(ctx: TrainContext): Promise<Map<string, string>> {
  const author = ctx.as('bahram');
  const ids = new Map(
    (await author.listAll<Row>('/v2/units')).map((u) => [u.code, u.id]),
  );
  for (const spec of LINE_UNITS) {
    if (ids.has(spec.code)) {
      ctx.tally.kept('line units');
      continue;
    }
    ctx.tally.created('line units');
    if (ctx.dryRun) continue;
    const created = await author.post<Row>(
      '/v2/units',
      { ...spec },
      `unit ${spec.code}`,
    );
    ids.set(spec.code, created.id);
  }
  return ids;
}

async function ensureAssets(
  ctx: TrainContext,
  units: Map<string, string>,
): Promise<void> {
  const author = ctx.as('bahram');
  const codes = new Set(
    (await author.listAll<Row>('/v2/assets')).map((a) => a.code),
  );
  for (const { unitCode, ...spec } of LINE_ASSETS) {
    if (codes.has(spec.code)) {
      ctx.tally.kept('line equipment');
      continue;
    }
    ctx.tally.created('line equipment');
    const unitId = units.get(unitCode);
    if (ctx.dryRun || !unitId) continue;
    await author.post(
      '/v2/assets',
      { ...spec, unitId, status: 'Active' },
      `asset ${spec.code}`,
    );
  }
}

async function ensureRoutes(
  ctx: TrainContext,
  units: Map<string, string>,
): Promise<void> {
  const author = ctx.as('bahram');
  const routes = await author.listAll<RouteRow>('/v2/flow-routes');
  for (const spec of LINE_ROUTES) {
    const [fromUnitId, toUnitId] = [units.get(spec.from), units.get(spec.to)];
    const found = routes.filter(
      (r) => r.fromUnitId === fromUnitId && r.toUnitId === toUnitId,
    );
    if (found.some((r) => r.state === 'approved')) {
      ctx.tally.kept('feed routes');
      continue;
    }
    ctx.tally.created('feed routes');
    if (ctx.dryRun || !fromUnitId || !toUnitId) continue;
    const draft =
      found.find((r) => r.state === 'draft') ??
      (await author.post<RouteRow>(
        '/v2/flow-routes',
        {
          fromUnitId,
          toUnitId,
          routeRole: 'feed',
          effectiveFrom: TIMES.commissioningFrom,
        },
        `route ${spec.from} to ${spec.to}`,
      ));
    await ctx
      .as('reza')
      .post(
        `/v2/flow-routes/${draft.id}/approve`,
        {},
        `approve route ${draft.id}`,
      );
  }
}

async function ensureReasons(ctx: TrainContext): Promise<void> {
  const author = ctx.as('bahram');
  const codes = new Set(
    (
      await author.listAll<Row>('/v2/reason-codes', { includeRetired: 'true' })
    ).map((r) => r.code),
  );
  for (const spec of LINE_REASONS) {
    if (codes.has(spec.code)) {
      ctx.tally.kept('line reason codes');
      continue;
    }
    ctx.tally.created('line reason codes');
    if (ctx.dryRun) continue;
    const body: Record<string, unknown> = {
      code: spec.code,
      name: spec.name,
      category: spec.category,
      effectiveFrom: TIMES.commissioningFrom,
    };
    if (spec.description) body.description = spec.description;
    if (spec.oee) body.defaultOeeComponent = spec.oee;
    if (spec.schedule) body.defaultScheduleClass = spec.schedule;
    await author.post('/v2/reason-codes', body, `reason ${spec.code}`);
  }
}

async function ensureCauses(ctx: TrainContext): Promise<void> {
  const author = ctx.as('bahram');
  const codes = new Set(
    (await author.listAll<Row>('/v2/rca-causes')).map((r) => r.code),
  );
  for (const cause of LINE_RCA_CAUSES) {
    if (codes.has(cause.code)) {
      ctx.tally.kept('line rca causes');
      continue;
    }
    ctx.tally.created('line rca causes');
    if (!ctx.dryRun)
      await author.post(
        '/v2/rca-causes',
        { ...cause },
        `rca cause ${cause.code}`,
      );
  }
}

export async function seedLine(ctx: TrainContext): Promise<void> {
  const units = await ensureUnits(ctx);
  await ensureAssets(ctx, units);
  await ensureRoutes(ctx, units);
  await ensureReasons(ctx);
  await ensureCauses(ctx);
}
