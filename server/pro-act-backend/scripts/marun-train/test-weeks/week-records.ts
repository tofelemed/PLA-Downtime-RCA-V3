/**
 * P4 4.11a: the lots and investigations of the test weeks. Leila records both lots, neda approves the transition lot;
 * farid opens and leads investigations A–D, links their stops, records the root cause and the actions, and moves each
 * case towards its target. A move the case's gates refuse (422) is reported in the tally, never forced.
 */
import { ApiError } from '../../demo-showcase/showcase-client';
import { UNIT } from '../train-catalog';
import { INVESTIGATIONS, ScheduledInvestigation } from './investigations';
import { stopEventId } from './messages';
import { LOTS, ScheduledLot, STOPS } from './schedule';
import { assetId, unitId, Week, WeekEvent, windowEvents } from './week-context';

interface Row {
  id: string;
  code?: string;
  lotCode?: string;
  title?: string;
  status?: string;
}

/** Statuses on the way to each target, after the case opens In Progress (Draft stays Draft). */
const PATH: Record<string, readonly string[]> = {
  Draft: [],
  'In Progress': [],
  Analysis: ['Analysis'],
  Monitoring: ['Analysis', 'Monitoring'],
  Closed: ['Analysis', 'Monitoring', 'Closure Review', 'Closed'],
};

async function recordLot(
  week: Week,
  lot: ScheduledLot,
  known: readonly Row[],
): Promise<void> {
  if (known.some((row) => row.lotCode === lot.lotCode)) {
    week.ctx.tally.kept('lots');
    return;
  }
  const body = {
    unitId: unitId(week, UNIT.code),
    productId: week.ids.productId,
    lotCode: lot.lotCode,
    dispositionClass: lot.dispositionClass,
    quantity: lot.quantity.toFixed(3),
    uom: 't',
    productionStart: lot.window.from,
    productionEnd: lot.window.to,
    evidenceRef: `Lab certificate ${lot.lotCode}`,
    reason: lot.reason,
  };
  const created = await week.ctx
    .as('leila')
    .post<Row>('/v2/lot-dispositions', body, `lot ${lot.lotCode}`);
  if (lot.approved)
    await week.ctx
      .as('neda')
      .post(
        `/v2/lot-dispositions/${created.id}/approve`,
        { reason: 'Lab results confirm the class' },
        `approve lot ${lot.lotCode}`,
      );
  week.ctx.tally.created('lots');
}

export async function recordLots(week: Week): Promise<void> {
  const known = await week.ctx
    .admin()
    .listAll<Row>('/v2/lot-dispositions', { unitId: unitId(week, UNIT.code) });
  for (const lot of LOTS) await recordLot(week, lot, known);
}

/** The stored events of the case's stops: gateway stops by event id, omid's by unit and start. */
function caseEvents(
  spec: ScheduledInvestigation,
  events: readonly WeekEvent[],
): WeekEvent[] {
  return STOPS.filter((s) => spec.stopKeys.includes(s.key)).flatMap((s) => {
    const found = events.find((e) =>
      s.via === 'gateway'
        ? e.eventId === stopEventId(s)
        : Date.parse(e.startTime) === Date.parse(s.start) && e.eventId === null,
    );
    return found ? [found] : [];
  });
}

async function openCase(
  week: Week,
  spec: ScheduledInvestigation,
): Promise<string> {
  const farid = week.ctx.ids.users.get('farid') ?? null;
  const body = {
    title: spec.title,
    description: spec.description,
    status: spec.target === 'Draft' ? 'Draft' : 'In Progress',
    priority: spec.priority,
    unitId: unitId(week, spec.unitCode),
    assetId: assetId(week, spec.equipmentCode),
    teamLeadId: farid,
    targetCloseDate: spec.targetCloseDate,
  };
  return (
    await week.ctx
      .as('farid')
      .post<Row>('/v2/rcas', body, `investigation ${spec.key}`)
  ).id;
}

async function fillCase(
  week: Week,
  id: string,
  spec: ScheduledInvestigation,
  events: readonly WeekEvent[],
): Promise<void> {
  const farid = week.ctx.as('farid');
  for (const event of caseEvents(spec, events))
    await farid.post(
      `/v2/rcas/${id}/links`,
      {
        linkType: 'event',
        targetId: event.id,
        reason: 'Stop covered by this investigation',
      },
      `link ${id} ${event.id}`,
    );
  if (spec.rootCause) {
    const causes = await farid.listAll<Row>('/v2/rca-causes');
    const causeCodeId =
      causes.find((c) => c.code === spec.rootCause?.causeCode)?.id ?? null;
    await farid.post(
      `/v2/rcas/${id}/causes`,
      { kind: 'root', causeCodeId, statement: spec.rootCause.statement },
      `cause ${id}`,
    );
  }
  const ownerId = week.ctx.ids.users.get('farid') ?? null;
  for (const action of spec.actions)
    await farid.post(
      `/v2/rcas/${id}/actions`,
      { title: action.title, ownerId, dueDate: action.dueDate, status: 'open' },
      `action ${id} ${action.title}`,
    );
}

/** Moves the case along its path; maryam takes the independent closure step. Stops at the first refused move. */
async function advanceCase(
  week: Week,
  id: string,
  spec: ScheduledInvestigation,
): Promise<void> {
  for (const to of PATH[spec.target]) {
    const who = to === 'Closed' ? 'maryam' : 'farid';
    try {
      await week.ctx
        .as(who)
        .post(
          `/v2/rcas/${id}/transitions`,
          { to, note: `Investigation ${spec.key}: ${to}` },
          `move ${id} ${to}`,
        );
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 422) throw error;
      week.ctx.tally.add(
        'investigation moves',
        0,
        0,
        `${spec.key} stopped before ${to}: ${error.code ?? '422'}`,
      );
      return;
    }
  }
}

export async function recordInvestigations(week: Week): Promise<void> {
  const known = await week.ctx.admin().listAll<Row>('/v2/rcas');
  const units = ['Extruder1', 'POLY1', 'BAG1'];
  const events = (
    await Promise.all(units.map((code) => windowEvents(week, code)))
  ).flat();
  for (const spec of INVESTIGATIONS) {
    if (known.some((row) => row.title === spec.title)) {
      week.ctx.tally.kept('investigations');
      continue;
    }
    const id = await openCase(week, spec);
    await fillCase(week, id, spec, events);
    await advanceCase(week, id, spec);
    week.ctx.tally.created('investigations');
  }
}
