/**
 * P4 4.11a: the lots and investigations of the test weeks. Leila records both lots, neda approves the transition lot;
 * farid opens and leads investigations A–D, links their stops, records the root cause and the actions, and moves each
 * case towards its target. The 5-Why, FMEA and the finished, verified action let A reach Closed and B Monitoring
 * (P4 review #8); a move the case's gates refuse is reported in the tally, never forced.
 */
import { ApiError } from '../../demo-showcase/showcase-client';
import { UNIT } from '../train-catalog';
import { INVESTIGATIONS, ScheduledInvestigation } from './investigations';
import { stopEventId } from './messages';
import {
  actionBody,
  actionOwner,
  caseBody,
  fiveWhyBody,
  fmeaBody,
  isGateRefusal,
} from './week-rca-gates';
import { LOTS, ScheduledLot, STOPS } from './schedule';
import {
  assetId,
  isSourceId,
  unitId,
  Week,
  WeekEvent,
  windowEvents,
} from './week-context';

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
        ? isSourceId(e.eventId, stopEventId(s))
        : Date.parse(e.startTime) === Date.parse(s.start) && e.eventId === null,
    );
    return found ? [found] : [];
  });
}

async function openCase(
  week: Week,
  spec: ScheduledInvestigation,
): Promise<string> {
  const body = caseBody(spec, {
    unitId: unitId(week, spec.unitCode),
    assetId: assetId(week, spec.equipmentCode),
    leadId: week.ctx.ids.users.get('farid') ?? null,
  });
  return (
    await week.ctx
      .as('farid')
      .post<Row>('/v2/rcas', body, `investigation ${spec.key}`)
  ).id;
}

async function linkStops(
  week: Week,
  id: string,
  spec: ScheduledInvestigation,
  events: readonly WeekEvent[],
): Promise<void> {
  for (const event of caseEvents(spec, events))
    await week.ctx.as('farid').post(
      `/v2/rcas/${id}/links`,
      {
        linkType: 'event',
        targetId: event.id,
        reason: 'Stop covered by this investigation',
      },
      `link ${id} ${event.id}`,
    );
}

/** The coded root cause, the 5-Why and the FMEA (P4 review #8). */
async function writeAnalysis(
  week: Week,
  id: string,
  spec: ScheduledInvestigation,
): Promise<void> {
  const farid = week.ctx.as('farid');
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
  const fiveWhy = fiveWhyBody(spec);
  if (fiveWhy)
    await farid.call('PUT', `/v2/rcas/${id}/analyses/five-why`, fiveWhy, {
      command: `five-why ${id}`,
    });
  if (spec.fmea)
    await farid.call(
      'PUT',
      `/v2/rcas/${id}/analyses/fmea`,
      fmeaBody(spec.fmea),
      {
        command: `fmea ${id}`,
      },
    );
}

/** The actions; a finished one whose window has ended is verified now (CA2), as the hourly worker would. */
async function writeActions(
  week: Week,
  id: string,
  spec: ScheduledInvestigation,
): Promise<void> {
  const farid = week.ctx.as('farid');
  for (const action of spec.actions) {
    const ownerId = week.ctx.ids.users.get(actionOwner(action)) ?? null;
    const row = await farid.post<{ id: string; rowVersion: number }>(
      `/v2/rcas/${id}/actions`,
      actionBody(action, ownerId),
      `action ${id} ${action.title}`,
    );
    if (action.done)
      await farid.post(
        `/v2/rca-actions/${row.id}/verify`,
        {},
        `verify ${row.id}`,
        {
          ifMatch: row.rowVersion,
        },
      );
  }
}

/** The body of a move: the closure request carries the residual risk; Closed is maryam's independent approval. */
function moveBody(spec: ScheduledInvestigation, to: string) {
  const note = `Investigation ${spec.key}: ${to}`;
  if (to === 'Closure Review')
    return { to, note, residualRisk: spec.residualRisk ?? undefined };
  return { to, note };
}

/**
 * Moves the case along its path (each move with the case's current `If-Match`). A refusal by the case's gates stops
 * the case and is reported, never forced; any other refusal (INVALID_TRANSITION included) is a seeder bug and throws.
 */
async function advanceCase(
  week: Week,
  id: string,
  spec: ScheduledInvestigation,
): Promise<void> {
  for (const to of PATH[spec.target]) {
    const who = week.ctx.as(to === 'Closed' ? 'maryam' : 'farid');
    const current = await who.get<{ rowVersion: number }>(`/v2/rcas/${id}`);
    try {
      await who.call('POST', `/v2/rcas/${id}/transitions`, moveBody(spec, to), {
        command: `move ${id} ${to}`,
        ifMatch: current.rowVersion,
      });
    } catch (error) {
      if (
        !(error instanceof ApiError) ||
        !isGateRefusal(error.status, error.code)
      )
        throw error;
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
    await linkStops(week, id, spec, events);
    await writeAnalysis(week, id, spec);
    await writeActions(week, id, spec);
    await advanceCase(week, id, spec);
    week.ctx.tally.created('investigations');
  }
}
