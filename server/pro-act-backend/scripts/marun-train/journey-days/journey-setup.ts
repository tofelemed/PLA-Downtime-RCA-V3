/**
 * The plant set-up the October journey days need, each step kept when already in place:
 * - the feed routes POLY1 → DRY1 → Extruder1 → BAG1 in force on 28–29 Oct (the dev plant's approved versions start
 *   31 Oct 00:00 Tehran; the seeder means them from commissioning, so a version from commissioning up to that start
 *   is added: bahram authors, reza approves), so the DRY1 stop of 29 Oct starves Extruder1 by derivation (7.7a);
 * - Extruder1's periods of the two days (sara materialises);
 * - per production day accounting on both dates, because OT declares one daily total for each (sara requests,
 *   reza approves; the cadence is never switched automatically, decision 16).
 */
import { UNIT, TIMES } from '../train-catalog';
import { LINE_ROUTES } from '../train-catalog-line';
import { unitId } from '../test-weeks/week-context';
import { Journey, purpose } from './journey-context';
import { JOURNEY_DAYS, JOURNEY_WINDOW } from './journey-schedule';
import { addDays } from '../test-weeks/schedule';

interface RouteRow {
  id: string;
  fromUnitId: string;
  toUnitId: string;
  state: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}

interface PeriodRow {
  id: string;
  localDate: string;
  shiftName: string | null;
}

const at = (instant: string) => Date.parse(instant);

function covers(route: RouteRow, instant: string): boolean {
  const end = route.effectiveTo === null ? Infinity : at(route.effectiveTo);
  return at(route.effectiveFrom) <= at(instant) && at(instant) < end;
}

async function backfillRoute(
  journey: Journey,
  routes: readonly RouteRow[],
  spec: { from: string; to: string },
): Promise<void> {
  const [fromUnitId, toUnitId] = [
    unitId(journey, spec.from),
    unitId(journey, spec.to),
  ];
  const approved = routes.filter(
    (r) =>
      r.fromUnitId === fromUnitId &&
      r.toUnitId === toUnitId &&
      r.state === 'approved',
  );
  if (approved.some((r) => covers(r, JOURNEY_WINDOW.from))) {
    journey.ctx.tally.kept('feed routes in force on 28–29 Oct');
    return;
  }
  const next = approved
    .map((r) => r.effectiveFrom)
    .filter((from) => at(from) > at(JOURNEY_WINDOW.from))
    .sort((a, b) => at(a) - at(b))[0];
  if (!next)
    throw new Error(
      `route ${spec.from} → ${spec.to} has no approved version to backfill up to`,
    );
  const draft = await journey.ctx.as('bahram').post<RouteRow>(
    '/v2/flow-routes',
    {
      fromUnitId,
      toUnitId,
      routeRole: 'feed',
      effectiveFrom: TIMES.commissioningFrom,
      effectiveTo: next,
      notes: `${spec.from} feeds ${spec.to} from commissioning, up to the approved version of ${next.slice(0, 10)}`,
    },
    purpose(journey, `route ${spec.from} to ${spec.to} from commissioning`),
  );
  await journey.ctx
    .as('reza')
    .post(
      `/v2/flow-routes/${draft.id}/approve`,
      {},
      purpose(journey, `approve route ${draft.id}`),
    );
  journey.ctx.tally.created('feed routes in force on 28–29 Oct');
}

export async function backfillRoutes(journey: Journey): Promise<void> {
  const routes = await journey.ctx
    .as('bahram')
    .listAll<RouteRow>('/v2/flow-routes');
  for (const spec of LINE_ROUTES) await backfillRoute(journey, routes, spec);
}

async function journeyPeriods(journey: Journey): Promise<PeriodRow[]> {
  return journey.ctx.admin().listAll<PeriodRow>('/v2/production-periods', {
    unitIds: unitId(journey, UNIT.code),
    from: JOURNEY_WINDOW.from,
    to: JOURNEY_WINDOW.to,
  });
}

export async function materializeDays(journey: Journey): Promise<void> {
  const result = await journey.ctx.as('sara').post<{
    created: number;
    skipped: number;
  }>('/v2/production-periods/materialize', { unitIds: [unitId(journey, UNIT.code)], from: JOURNEY_WINDOW.from, to: JOURNEY_WINDOW.to }, purpose(journey, 'materialize 28–29 Oct'));
  journey.ctx.tally.add(
    'journey periods',
    result.created,
    result.skipped,
    `${JOURNEY_WINDOW.from} → ${JOURNEY_WINDOW.to}`,
  );
}

/** sara requests per production day accounting on 28–29 Oct and reza approves, unless both days are already day grain. */
export async function accountPerDay(journey: Journey): Promise<void> {
  const periods = await journeyPeriods(journey);
  const perDay = JOURNEY_DAYS.every((date) =>
    periods.some((p) => p.localDate === date && p.shiftName === null),
  );
  if (perDay) {
    journey.ctx.tally.kept('28–29 Oct accounted per day');
    return;
  }
  const request = await journey.ctx.as('sara').post<{ requestId: string }>(
    '/v2/unit-period-grains',
    {
      unitId: unitId(journey, UNIT.code),
      fromDate: JOURNEY_DAYS[0],
      untilDate: addDays(JOURNEY_DAYS[JOURNEY_DAYS.length - 1], 1),
      grain: 'day',
      reason:
        'OT declared one daily total for 28 and 29 Oct (the October journey days)',
    },
    purpose(journey, 'cadence per day 28–29 Oct'),
  );
  await journey.ctx
    .as('reza')
    .post(
      `/v2/unit-period-grains/requests/${request.requestId}/approve`,
      {},
      purpose(journey, `approve cadence ${request.requestId}`),
    );
  journey.ctx.tally.created('28–29 Oct accounted per day');
}

/** The day period of `date` (after `accountPerDay`). */
export async function dayPeriodId(
  journey: Journey,
  date: string,
): Promise<string> {
  const found = (await journeyPeriods(journey)).find(
    (p) => p.localDate === date && p.shiftName === null,
  );
  if (!found) throw new Error(`no day period of ${date}`);
  return found.id;
}
