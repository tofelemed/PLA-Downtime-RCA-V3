import { call } from '../../test-utils/downtime-world';

/** The crews the persona specs add on the demo site, a new one each run (manager-1 J2a / J2c, masterdata-3 MDA-04a). */
const E2E_CREW_PREFIXES = ['P-MGR-crew', 'P-MDA-crew'];

interface CrewRow {
  id: string;
  name: string;
}

interface RotationRow {
  id: string;
  effectiveTo: string | null;
  started: boolean;
  rowVersion: number;
}

const itemsOf = <T>(body: unknown): T[] => (body as { items?: T[] } | undefined)?.items ?? [];

async function nextOperationalDate(token: string): Promise<string> {
  const clock = await call<{ operationalDate: string }>(token, 'GET', '/v2/plant-clock');
  if (clock.status !== 200) throw new Error(`plant clock: ${clock.status} ${JSON.stringify(clock.body)}`);
  const next = new Date(`${clock.body.operationalDate}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

/** Deleted before it starts; once started only its end can change, and the earliest end is the next operational date. */
async function clearRotation(token: string, rotation: RotationRow, next: string): Promise<void> {
  if (!rotation.started) {
    const deleted = await call(token, 'DELETE', `/v2/crew-rotations/${rotation.id}`);
    if (deleted.status !== 204) throw new Error(`delete rotation: ${deleted.status} ${JSON.stringify(deleted.body)}`);
    return;
  }
  if (rotation.effectiveTo !== null && rotation.effectiveTo <= next) return;
  const ended = await call(token, 'PATCH', `/v2/crew-rotations/${rotation.id}`, { effectiveTo: next }, { 'If-Match': `"${rotation.rowVersion}"` });
  if (ended.status !== 200) throw new Error(`end rotation: ${ended.status} ${JSON.stringify(ended.body)}`);
}

/**
 * Two crews of a site may not work the same shift on the same date (P7 7.2b, D-P7-2: 409 CREW_ROTATION_OVERLAP), and
 * every run adds a new crew with an open-ended A/B/C rotation. Before a spec adds one, the rotations earlier runs left
 * are cleared (a calendar writer's token); the returned next operational date is the first date free for the new one.
 */
export async function clearEarlierE2eRotations(token: string): Promise<string> {
  const next = await nextOperationalDate(token);
  const crews = await call<unknown>(token, 'GET', '/v2/crews?limit=200');
  if (crews.status !== 200) throw new Error(`crews: ${crews.status} ${JSON.stringify(crews.body)}`);
  const e2eCrews = itemsOf<CrewRow>(crews.body).filter((crew) => E2E_CREW_PREFIXES.some((prefix) => crew.name.startsWith(prefix)));
  for (const crew of e2eCrews) {
    const rotations = await call<unknown>(token, 'GET', `/v2/crew-rotations?crewId=${crew.id}&limit=50`);
    if (rotations.status !== 200) throw new Error(`rotations: ${rotations.status} ${JSON.stringify(rotations.body)}`);
    for (const rotation of itemsOf<RotationRow>(rotations.body)) await clearRotation(token, rotation, next);
  }
  return next;
}
