/**
 * Guide lesson 7 / E2E §6, corrected in P4 4.11a: the default-site calendar (Asia/Tehran, operational day from 06:00,
 * effective 17 Oct 2026, shifts Day 06–18 and Night 18–06, no exclusions) drafted by Bahram and published by Reza,
 * and crews A–D on a 2 days, 2 nights, 4 off rotation anchored 1, 3, 5 and 7 Nov 2026 (labels only; they never
 * change scheduled time).
 *
 * On a plant that already exists (P4 review #2) the older setup is superseded, never reset: a 06:00 Extruder1 override
 * is published first when the one in force starts the day elsewhere (else every site version is refused with
 * DAY_START_DIFFERS_FROM_UNIT_OVERRIDE), each crew gets the corrected rotation when it lacks it, and then a new site
 * calendar version is published that regenerates the instances from 17 Oct. Crews come before the calendar, so its
 * regeneration names them on past instances too.
 */
import {
  CalendarVersionRow,
  DAY_START,
  inForceVersion,
  isCorrectedCalendar,
  RotationRow,
  rotationMatches,
} from './calendar-supersede';
import { CREWS, PLANT, SHIFTS, TIMES, UNIT } from './train-catalog';
import { known, TrainContext } from './train-context';

interface CrewRow {
  id: string;
  name: string;
}

const SUPERSEDE_REASON =
  'Corrected HDPE-TRAIN setup: 2 × 12 h shifts from 06:00 (P4 4.11a)';

const listVersions = (ctx: TrainContext) =>
  ctx.as('bahram').listAll<CalendarVersionRow>('/v2/calendar-versions');

/** Bahram drafts (or reuses a matching draft of the scope), Reza publishes; a superseding publish regenerates. */
async function publishCorrected(
  ctx: TrainContext,
  versions: readonly CalendarVersionRow[],
  scope: { unitId: string | null; supersedes: boolean; what: string },
): Promise<void> {
  const draft =
    versions.find(
      (v) =>
        v.unitId === scope.unitId &&
        v.state === 'draft' &&
        v.effectiveFrom.slice(0, 10) === TIMES.operationalDate &&
        isCorrectedCalendar(v),
    ) ??
    (await ctx.as('bahram').post<CalendarVersionRow>(
      '/v2/calendar-versions',
      {
        timezone: PLANT.timezone,
        operationalDayStart: DAY_START,
        shiftTemplates: SHIFTS.map((s) => ({ ...s })),
        effectiveFrom: TIMES.operationalDate,
        ...(scope.unitId ? { unitId: scope.unitId } : {}),
      },
      scope.what,
    ));
  const body = scope.supersedes
    ? { reason: SUPERSEDE_REASON, regenerateFrom: TIMES.operationalDate }
    : {};
  await ctx
    .as('reza')
    .post(
      `/v2/calendar-versions/${draft.id}/publish`,
      body,
      `publish ${scope.what} ${draft.id}`,
    );
}

/** The Extruder1 override in force must start the day at 06:00 before a site version can be published. */
async function ensureUnitOverride(ctx: TrainContext): Promise<void> {
  const unitId = ctx.ids.unitId;
  if (!known(ctx, unitId, `unit ${UNIT.code}`)) return;
  const versions = await listVersions(ctx);
  const override = inForceVersion(versions, unitId);
  if (!override || isCorrectedCalendar(override)) {
    ctx.tally.kept('calendar unit override');
    return;
  }
  ctx.tally.created('calendar unit override');
  if (ctx.dryRun) return;
  await publishCorrected(ctx, versions, {
    unitId,
    supersedes: true,
    what: `calendar override ${UNIT.code}`,
  });
}

async function ensureCalendar(ctx: TrainContext): Promise<void> {
  const versions = await listVersions(ctx);
  const site = inForceVersion(versions, null);
  if (site && isCorrectedCalendar(site)) {
    ctx.tally.kept('calendar');
    return;
  }
  ctx.tally.created('calendar');
  if (ctx.dryRun) return;
  await publishCorrected(ctx, versions, {
    unitId: null,
    supersedes: site !== undefined,
    what: 'calendar default site',
  });
}

async function ensureRotation(
  ctx: TrainContext,
  crew: CrewRow,
  spec: { cycle: readonly (string | null)[]; anchorDate: string },
): Promise<void> {
  const author = ctx.as('bahram');
  const rotations = await author.listAll<RotationRow>('/v2/crew-rotations', {
    crewId: crew.id,
  });
  if (rotations.some((r) => rotationMatches(r, spec))) {
    ctx.tally.kept('crew rotations');
    return;
  }
  ctx.tally.created('crew rotations');
  if (ctx.dryRun) return;
  await author.post(
    '/v2/crew-rotations',
    {
      crewId: crew.id,
      pattern: { anchorDate: spec.anchorDate, cycle: [...spec.cycle] },
      effectiveFrom: TIMES.operationalDate,
    },
    `rotation ${crew.name} ${spec.anchorDate}`,
  );
}

async function ensureCrews(ctx: TrainContext): Promise<void> {
  const author = ctx.as('bahram');
  const crews = await author.listAll<CrewRow>('/v2/crews');
  for (const spec of CREWS) {
    let crew = crews.find((c) => c.name === spec.name);
    if (crew) ctx.tally.kept('crews');
    else {
      ctx.tally.created('crews');
      if (ctx.dryRun) {
        ctx.tally.created('crew rotations');
        continue;
      }
      crew = await author.post<CrewRow>(
        '/v2/crews',
        { name: spec.name },
        `crew ${spec.name}`,
      );
    }
    await ensureRotation(ctx, crew, spec);
  }
}

export async function seedCalendar(ctx: TrainContext): Promise<void> {
  await ensureUnitOverride(ctx);
  await ensureCrews(ctx);
  await ensureCalendar(ctx);
}
