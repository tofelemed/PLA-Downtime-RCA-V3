/**
 * P4 4.11a: the people's part of the test weeks after the intake. Omid records the bagging stops (BAG1 has no signal);
 * on each weigher-fault day sara answers the daily total's review item with "account this day per day" and reza
 * approves; leila codes the declared losses of 1–11 Nov by tonnes; shirin verifies the coded stops of 1–8 Nov.
 */
import { UNIT } from '../train-catalog';
import { plaEventId } from './messages';
import {
  addDays,
  plaFigures,
  shiftsOf,
  ScheduledStop,
  STOPS,
  TEST_DAYS,
  WEIGHER_FAULT_DAYS,
  WORKFLOW,
} from './schedule';
import {
  assetId,
  bySourceId,
  reasonId,
  unitId,
  Week,
  WeekEvent,
  windowEvents,
} from './week-context';

interface ReviewItem {
  id: string;
  kind: string;
  state: string;
}

const sameInstant = (a: string, b: string) => Date.parse(a) === Date.parse(b);

function bagStopBody(week: Week, stop: ScheduledStop): Record<string, unknown> {
  const body: Record<string, unknown> = {
    unitId: unitId(week, 'BAG1'),
    startTime: stop.start,
    endTime: stop.end,
    physicalType: 'downtime',
  };
  if (stop.equipmentCode) body.assetId = assetId(week, stop.equipmentCode);
  if (stop.reasonCode) body.reasonCodeId = reasonId(week, stop.reasonCode);
  return body;
}

export async function recordBagStops(week: Week): Promise<void> {
  const stored = await windowEvents(week, 'BAG1');
  for (const stop of STOPS.filter((s) => s.via === 'omid')) {
    if (stored.some((event) => sameInstant(event.startTime, stop.start))) {
      week.ctx.tally.kept('bagging stops');
      continue;
    }
    await week.ctx
      .as('omid')
      .post(
        '/v2/production-events',
        bagStopBody(week, stop),
        `bagging stop ${stop.key}`,
      );
    week.ctx.tally.created('bagging stops');
  }
}

async function openGrainItem(
  week: Week,
  event: WeekEvent,
): Promise<ReviewItem | undefined> {
  const history = await week.ctx.admin().get<{
    reviewItems: ReviewItem[];
  }>(`/v2/production-events/${event.id}/revisions`);
  return history.reviewItems.find(
    (item) => item.kind === 'declared_grain_mismatch' && item.state === 'open',
  );
}

/** Sara asks for the fault day per day from the review item ("account this day per day"); reza approves. */
async function accountDayPerDay(
  week: Week,
  date: string,
  event: WeekEvent,
): Promise<void> {
  const item = await openGrainItem(week, event);
  if (!item) {
    week.ctx.tally.kept('weigher-fault days per day');
    return;
  }
  const body = {
    unitId: unitId(week, UNIT.code),
    fromDate: date,
    untilDate: addDays(date, 1),
    grain: 'day',
    reason: 'Belt weigher fault: OT declared one daily total for this day',
    reviewItemId: item.id,
  };
  const request = await week.ctx.as('sara').post<{
    requestId: string;
  }>('/v2/unit-period-grains', body, `cadence per day ${date}`);
  await week.ctx
    .as('reza')
    .post(
      `/v2/unit-period-grains/requests/${request.requestId}/approve`,
      {},
      `approve cadence ${request.requestId}`,
    );
  week.ctx.tally.created('weigher-fault days per day');
}

export async function accountFaultDays(week: Week): Promise<void> {
  const events = await windowEvents(week, UNIT.code);
  for (const date of WEIGHER_FAULT_DAYS) {
    const event = bySourceId(events, plaEventId(date, null));
    if (!event) throw new Error(`the daily total of ${date} has not arrived`);
    await accountDayPerDay(week, date, event);
  }
}

/** Leila splits one declared loss by tonnes (Σ = the shortfall); a coded loss is kept. */
async function codeLoss(
  week: Week,
  event: WeekEvent,
  date: string,
  shift: 'Day' | 'Night' | null,
): Promise<void> {
  if (event.reasonCodeId) {
    week.ctx.tally.kept('declared losses coded');
    return;
  }
  const fresh = await week.ctx
    .as('leila')
    .get<WeekEvent>(`/v2/production-events/${event.id}`);
  const reasonWeights = plaFigures(date, shift).reasons.map((r) => ({
    reasonCodeId: reasonId(week, r.reasonCode),
    quantity: r.quantity.toFixed(3),
  }));
  const body = {
    reasonWeights,
    changeReason: 'Declared loss coded by tonnes from the shift log',
  };
  await week.ctx
    .as('leila')
    .call('PATCH', `/v2/production-events/${event.id}`, body, {
      ifMatch: fresh.rowVersion,
    });
  week.ctx.tally.created('declared losses coded');
}

export async function codeDeclaredLosses(week: Week): Promise<void> {
  const events = await windowEvents(week, UNIT.code);
  for (const date of TEST_DAYS.filter((d) => d <= WORKFLOW.codedThrough)) {
    for (const shift of shiftsOf(date)) {
      const event = bySourceId(events, plaEventId(date, shift));
      if (!event)
        throw new Error(
          `the declared loss ${plaEventId(date, shift)} has not arrived`,
        );
      await codeLoss(week, event, date, shift);
    }
  }
}

/** Shirin verifies the coded, closed stops of 1–8 Nov she has not verified yet. */
export async function verifyStops(week: Week): Promise<void> {
  const units = ['Extruder1', 'POLY1', 'DRY1', 'BAG1'];
  const events = (
    await Promise.all(units.map((code) => windowEvents(week, code)))
  ).flat();
  const due = events.filter(
    (e) =>
      e.classification.physicalType === 'downtime' &&
      e.reasonCodeId !== null &&
      e.endTime !== null &&
      !e.verification.verifiedAt &&
      (e.productionDate ?? '') <= WORKFLOW.verifiedThrough,
  );
  if (due.length === 0) return;
  await week.ctx
    .as('shirin')
    .post(
      '/v2/production-events/verification',
      { eventIds: due.map((e) => e.id) },
      'verify stops 1–8 Nov',
    );
  week.ctx.tally.add('stops verified', due.length, 0);
}
