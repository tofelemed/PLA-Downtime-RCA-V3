/**
 * Guide lesson 9 / E2E §13: MQTT output priority for Extruder1 at boundary extruder_outlet. The
 * integration administrator (Mina) proposes it and the production accountant (Sara), who governs
 * measurement authority, approves it: approval needs a production accountant other than the proposer, and
 * Reza (manager approver) does not hold that role. Commissioning backdate to 17 Oct 2026 02:00Z (owner,
 * DECISIONS 2026-10-18), allowed only while no period of the unit has been calculated.
 */
import {
  BACKDATE_INSTANTS,
  BACKDATE_REASON,
  SOURCE_AUTHORITY,
} from './train-catalog-setup';
import { mappingEffectiveFrom } from './integration-supersede';
import { known, TrainContext } from './train-context';

interface AuthorityPolicy {
  primarySource?: string;
  measurementHierarchy?: {
    entries?: ReadonlyArray<{ source?: string; signalSourceKey?: string }>;
  } | null;
}

interface AuthorityInForce {
  unitId: string | null;
  effectiveFrom: string;
  policy: AuthorityPolicy;
}

interface AuthorityVersion {
  id: string;
  state: string;
  policy: AuthorityPolicy;
}

const GATEWAY_COUNTER =
  SOURCE_AUTHORITY.measurementHierarchy.entries[0].signalSourceKey;

/**
 * MQTT is the primary and every MQTT rank that names a signal names the gateway totaliser (4.11b): an older version
 * naming the pre-gateway key `EXT1-Throughput` makes the actuals engine read that signal and measure nothing.
 */
export function namesGatewayCounter(policy: AuthorityPolicy): boolean {
  if (policy.primarySource !== 'mqtt') return false;
  const named = (policy.measurementHierarchy?.entries ?? []).filter(
    (entry) => entry.source === 'mqtt' && entry.signalSourceKey,
  );
  return (
    named.length > 0 &&
    named.every((entry) => entry.signalSourceKey === GATEWAY_COUNTER)
  );
}

/** The commissioning backdate, or a minute after the unit's version in force (a later version must start after it). */
export function supersedingFrom(
  current: Pick<AuthorityInForce, 'unitId' | 'effectiveFrom'>,
  unitId: string,
): string {
  const backdate = BACKDATE_INSTANTS.sourceAuthority;
  return current.unitId === unitId
    ? mappingEffectiveFrom([current], backdate)
    : backdate;
}

async function proposal(
  ctx: TrainContext,
  unitId: string,
  effectiveFrom: string,
): Promise<AuthorityVersion> {
  const drafts = await ctx
    .as('mina')
    .listAll<AuthorityVersion>('/v2/source-authority/versions', {
      unitId,
      state: 'proposed',
    });
  const open = drafts.find((d) => namesGatewayCounter(d.policy));
  if (open) return open;
  const { measurementHierarchy, notes } = SOURCE_AUTHORITY;
  return ctx.as('mina').post<AuthorityVersion>(
    '/v2/source-authority/versions',
    {
      unitId,
      measurementHierarchy,
      notes,
      effectiveFrom,
      backdateReason: BACKDATE_REASON,
    },
    'source authority Extruder1 mqtt',
  );
}

export async function seedSourceAuthority(ctx: TrainContext): Promise<void> {
  if (!known(ctx, ctx.ids.unitId, 'unit Extruder1')) return;
  const unitId = ctx.ids.unitId;
  const current = await ctx
    .as('sara')
    .get<AuthorityInForce>(`/v2/source-authority?unitId=${unitId}`);
  if (current.unitId === unitId && namesGatewayCounter(current.policy)) {
    ctx.tally.kept('source authority');
    return;
  }
  const effectiveFrom = supersedingFrom(current, unitId);
  ctx.tally.add('source authority', 1, 0, `MQTT, from ${effectiveFrom}`);
  if (ctx.dryRun) return;
  const draft = await proposal(ctx, unitId, effectiveFrom);
  await ctx
    .as('sara')
    .post(
      `/v2/source-authority/versions/${draft.id}/approve`,
      { reason: SOURCE_AUTHORITY.approvalReason },
      `approve source authority ${draft.id}`,
    );
}
