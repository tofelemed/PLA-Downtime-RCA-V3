/**
 * P4 4.11a (A33): the plant-wide declared loss accounting version and Extruder1's PLA cadence. Sara drafts the version
 * with the commissioning backdate (17 Oct 06:00 Tehran) and reza approves it; then sara requests Extruder1 per shift from
 * 17 Oct and reza approves the request. Runs before the plan: approved periods would block the backdate.
 */
import { TIMES, UNIT } from './train-catalog';
import {
  BACKDATE_INSTANTS,
  BACKDATE_REASON,
  EXT1_CADENCE,
  LOSS_ACCOUNTING,
} from './train-catalog-setup';
import { known, TrainContext } from './train-context';

interface VersionRow {
  id: string;
  unitId: string | null;
  state: string;
  policy: { lossBasis: string };
}

const STRAY_DRAFT_REASON =
  'HDPE-TRAIN accounts declared losses (A33); the provisioning computed draft is not used';

interface GrainRow {
  id: string;
  fromDate: string;
  grain: string;
  state: string;
  requestId: string;
}

interface RequestRow {
  requestId: string;
}

/** Plant-wide computed drafts (provisioning drafts version 1 of `loss_accounting`, computed). */
export function strayComputedDrafts<T extends VersionRow>(
  versions: readonly T[],
): T[] {
  return versions.filter(
    (v) =>
      v.unitId === null &&
      v.state === 'proposed' &&
      v.policy.lossBasis !== 'declared',
  );
}

/**
 * Reza rejects the seeded computed draft with a reason before the declared version is approved (P4 review #6): left
 * open, an approver could later approve it from the inbox and flip the plant to computed.
 */
async function rejectStrayDrafts(
  ctx: TrainContext,
  versions: readonly VersionRow[],
): Promise<void> {
  for (const draft of strayComputedDrafts(versions)) {
    ctx.tally.add('loss accounting drafts rejected', 1, 0, draft.id);
    if (ctx.dryRun) continue;
    await ctx
      .as('reza')
      .post(
        `/v2/loss-accounting/versions/${draft.id}/reject`,
        { reason: STRAY_DRAFT_REASON },
        `reject loss accounting ${draft.id}`,
      );
  }
}

async function ensureLossAccounting(ctx: TrainContext): Promise<void> {
  const sara = ctx.as('sara');
  const versions = await sara.listAll<VersionRow>(
    '/v2/loss-accounting/versions',
  );
  await rejectStrayDrafts(ctx, versions);
  const plantWide = versions.filter(
    (v) => v.unitId === null && v.policy.lossBasis === 'declared',
  );
  if (plantWide.some((v) => v.state === 'approved')) {
    ctx.tally.kept('loss accounting');
    return;
  }
  ctx.tally.created('loss accounting');
  if (ctx.dryRun) return;
  const { approvalReason, ...policy } = LOSS_ACCOUNTING;
  const draft =
    plantWide.find((v) => v.state === 'proposed') ??
    (await sara.post<VersionRow>(
      '/v2/loss-accounting/versions',
      {
        ...policy,
        effectiveFrom: BACKDATE_INSTANTS.lossAccounting,
        backdateReason: BACKDATE_REASON,
      },
      'loss accounting declared',
    ));
  await ctx
    .as('reza')
    .post(
      `/v2/loss-accounting/versions/${draft.id}/approve`,
      { reason: approvalReason },
      `approve loss accounting ${draft.id}`,
    );
}

async function ensureCadence(ctx: TrainContext): Promise<void> {
  const unitId = ctx.ids.unitId;
  if (!known(ctx, unitId, `unit ${UNIT.code}`)) return;
  const sara = ctx.as('sara');
  const rows = await sara.listAll<GrainRow>('/v2/unit-period-grains', {
    unitId,
  });
  const mine = rows.filter(
    (row) => row.fromDate === TIMES.operationalDate && row.grain === 'shift',
  );
  if (mine.some((row) => row.state === 'approved')) {
    ctx.tally.kept('pla cadence');
    return;
  }
  ctx.tally.created('pla cadence');
  if (ctx.dryRun) return;
  const open = mine.find((row) => row.state === 'proposed');
  const requestId =
    open?.requestId ??
    (
      await sara.post<RequestRow>(
        '/v2/unit-period-grains',
        { unitId, ...EXT1_CADENCE },
        `cadence ${UNIT.code}`,
      )
    ).requestId;
  await ctx
    .as('reza')
    .post(
      `/v2/unit-period-grains/requests/${requestId}/approve`,
      {},
      `approve cadence ${requestId}`,
    );
}

export async function seedCadence(ctx: TrainContext): Promise<void> {
  await ensureLossAccounting(ctx);
  await ensureCadence(ctx);
}
