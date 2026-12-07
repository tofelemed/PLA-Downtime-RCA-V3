/**
 * The two measurement signals of the demo feed, bound to the gateway connection and the chosen unit: a tonnes counter
 * and the run state. The gateway's measurement handler binds a sample by its `point` (`source_key`) and connection;
 * without these every point of a batch would be reported `unmapped`.
 */
import { SIM_SIGNALS, SignalPlan } from './demo-mqtt-plan';
import {
  createUnlessDryRun,
  Outcome,
  report,
  SeedContext,
  seedKey,
} from './seed-support';

interface SignalRow {
  id: string;
  sourceKey: string;
  effectiveTo: string | null;
}

export interface SignalTargets {
  /** the gateway connection; null in a dry run that would create it */
  connectionId: string | null;
  /** the unit's measurement topic (`<prefix>/measurement/<unit_code>`), kept as the signal's source path */
  sourcePath: string;
  /** the chosen unit; null in a dry run that would create it */
  unitId: string | null;
}

function signalBody(plan: SignalPlan, targets: SignalTargets) {
  return {
    connectionId: targets.connectionId,
    name: plan.name,
    sourceKey: plan.sourceKey,
    sourcePath: targets.sourcePath,
    unitId: targets.unitId,
    semanticType: plan.semanticType,
    ...(plan.canonicalUom ? { canonicalUom: plan.canonicalUom } : {}),
    interpolation: 'step',
    // the simulated counter drops every few samples: a drop is a reset, never a negative quantity
    ...(plan.semanticType === 'counter' ? { resetPolicy: 'detect_drop' } : {}),
    isAuthority: false,
  };
}

function describe(plan: SignalPlan): string {
  const uom = plan.canonicalUom ? `, ${plan.canonicalUom}` : '';
  return `signal ${plan.sourceKey} (${plan.semanticType}${uom})`;
}

export async function ensureSignals(
  ctx: SeedContext,
  targets: SignalTargets,
): Promise<Outcome[]> {
  const rows = targets.connectionId
    ? await ctx.client.listAll<SignalRow>('/api/v2/signals', {
        connectionId: targets.connectionId,
      })
    : [];
  const outcomes: Outcome[] = [];
  for (const plan of SIM_SIGNALS) {
    const what = describe(plan);
    const current = rows.find(
      (row) => row.sourceKey === plan.sourceKey && row.effectiveTo === null,
    );
    if (current) {
      outcomes.push(report(ctx, { what, status: 'kept', id: current.id }));
      continue;
    }
    outcomes.push(
      await createUnlessDryRun(ctx, what, () =>
        createSignal(ctx, plan, targets),
      ),
    );
  }
  return outcomes;
}

async function createSignal(
  ctx: SeedContext,
  plan: SignalPlan,
  targets: SignalTargets,
): Promise<{ id: string }> {
  if (!targets.connectionId || !targets.unitId) {
    throw new Error(
      `signal ${plan.sourceKey}: no connection or unit to bind to`,
    );
  }
  const { body } = await ctx.client.write<SignalRow>(
    'POST',
    '/api/v2/signals',
    signalBody(plan, targets),
    {
      idempotencyKey: seedKey([
        ctx.tenantId,
        'signal',
        targets.connectionId,
        plan.sourceKey,
        targets.unitId,
      ]),
    },
  );
  return { id: body.id };
}
