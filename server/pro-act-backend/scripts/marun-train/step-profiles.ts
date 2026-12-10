/**
 * Guide lesson 6 / E2E §7: a production profile per grade (Extruder1 × product × normal, t per hour,
 * Single stream, from 17 Oct 2026 06:00) drafted by Bahram with its Sustained and Planning rate drafts (a
 * profile is approved only with a rate, B6), then approved by Reza, and each rate approved separately (profile
 * approval alone does not approve its rates): HD5502 28 t/h, TRAIN-B 24 t/h.
 */
import { OPERATING_MODE, PRODUCTS, ProductSpec, TIMES } from './train-catalog';
import { known, TrainContext } from './train-context';

interface ProfileRow {
  id: string;
  productId: string;
  operatingMode: string;
  state: string;
}

interface RateRow {
  id: string;
  rateKind: string;
  state: string;
}

const RATE_KINDS = ['sustained', 'planning'] as const;

const profileBody = (unitId: string, productId: string) => ({
  unitId,
  productId,
  operatingMode: OPERATING_MODE,
  quantityUom: 't',
  rateTimebase: 'h',
  capacityModel: 'single_stream',
  effectiveFrom: TIMES.dayStart,
});

/** The profile of a grade: the approved one, else its draft (created by Bahram when missing); null in a dry run without one. */
async function ensureDraftProfile(
  ctx: TrainContext,
  spec: ProductSpec,
  existing: ProfileRow[],
): Promise<{ id: string; approved: boolean } | null> {
  const productId = ctx.ids.products.get(spec.code);
  if (!known(ctx, productId, `product ${spec.code}`)) return null;
  const found = existing.find(
    (p) =>
      p.productId === productId &&
      p.operatingMode === OPERATING_MODE &&
      p.state !== 'retired',
  );
  if (found?.state === 'approved') {
    ctx.tally.kept('profiles');
    return { id: found.id, approved: true };
  }
  ctx.tally.created('profiles');
  if (ctx.dryRun) return found ? { id: found.id, approved: false } : null;
  const profile =
    found ??
    (await ctx
      .as('bahram')
      .post<ProfileRow>(
        '/v2/profiles',
        profileBody(ctx.ids.unitId, productId),
        `profile ${spec.code}`,
      ));
  return { id: profile.id, approved: false };
}

/** The draft of a rate kind to approve (created by Bahram when missing); null when one is approved or in a dry run. */
async function ensureDraftRate(
  ctx: TrainContext,
  profileId: string,
  kind: string,
  rate: string,
): Promise<string | null> {
  const author = ctx.as('bahram');
  const rates = (
    await author.listAll<RateRow>(`/v2/profiles/${profileId}/rates`)
  ).filter((r) => r.rateKind === kind);
  if (rates.some((r) => r.state === 'approved')) {
    ctx.tally.kept('rates');
    return null;
  }
  ctx.tally.created('rates');
  if (ctx.dryRun) return null;
  const draft =
    rates.find((r) => r.state === 'draft') ??
    (await author.post<RateRow>(
      `/v2/profiles/${profileId}/rates`,
      { rateKind: kind, rate, timebase: 'h', effectiveFrom: TIMES.dayStart },
      `rate ${profileId} ${kind}`,
    ));
  return draft.id;
}

/**
 * Rates are drafted before the profile is approved: a profile version without a planning or sustained rate is refused
 * (422 PROFILE_WITHOUT_RATES); Reza then approves the profile and each rate.
 */
async function seedGrade(
  ctx: TrainContext,
  spec: ProductSpec,
  existing: ProfileRow[],
): Promise<string | null> {
  const profile = await ensureDraftProfile(ctx, spec, existing);
  if (!profile) return null;
  const drafts: string[] = [];
  for (const kind of RATE_KINDS) {
    const draft = await ensureDraftRate(ctx, profile.id, kind, spec.rate);
    if (draft) drafts.push(draft);
  }
  if (ctx.dryRun) return profile.id;
  const reza = ctx.as('reza');
  if (!profile.approved)
    await reza.post(
      `/v2/profiles/${profile.id}/approve`,
      {},
      `approve profile ${profile.id}`,
    );
  for (const draft of drafts)
    await reza.post(`/v2/rates/${draft}/approve`, {}, `approve rate ${draft}`);
  return profile.id;
}

export async function seedProfiles(ctx: TrainContext): Promise<void> {
  if (!known(ctx, ctx.ids.unitId, 'unit Extruder1')) return;
  const existing = await ctx
    .as('bahram')
    .listAll<ProfileRow>('/v2/profiles', { unitId: ctx.ids.unitId });
  for (const spec of PRODUCTS) {
    const profileId = await seedGrade(ctx, spec, existing);
    if (!profileId) {
      ctx.tally.add('rates', RATE_KINDS.length, 0);
      continue;
    }
    ctx.ids.profiles.set(spec.code, profileId);
  }
}
