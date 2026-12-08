import { RcaWorld } from './support/rca-world';

interface Evaluation {
  trigger: string;
  provisional: boolean;
  detail: Record<string, unknown>;
}

/**
 * D05 (7.4) on real Postgres with the seeded pilot policy (2 h duration): the duration trigger measures the
 * whole stop occurrence (all its live parts), a stop still classed unknown is evaluated, a planned one is not.
 */
describe('RCA duration trigger per occurrence (D05)', () => {
  const env = new RcaWorld();
  const durationOf = (eventId: string) =>
    env.rows<Evaluation>(
      `SELECT "trigger", provisional, detail FROM rca_trigger_evaluations
        WHERE event_id = $1 AND "trigger" = 'duration'`,
      [eventId],
    );

  beforeAll(() => env.start());
  afterAll(() => env.stop());

  it('a stop split 1.5 h + 1 h fires on the second part with the occurrence seconds', async () => {
    const first = await env.stopEvent(env.world.unitA2, 600, 510);
    const second = await env.stopEvent(env.world.unitA2, 510, 450);
    await env.rows(
      `UPDATE production_events SET occurrence_id = (SELECT occurrence_id FROM production_events WHERE id = $1)
        WHERE id = $2`,
      [first, second],
    );
    await env.triggers().evaluate(env.world.tenantA, second);
    const [fired] = await durationOf(second);
    expect(fired).toMatchObject({ provisional: false });
    expect(fired.detail).toMatchObject({
      thresholdSeconds: 7200,
      scheduleClass: 'unplanned',
    });
    expect(Number(fired.detail.occurrenceSeconds)).toBeGreaterThanOrEqual(8990);
  });

  it('a 2.5 h stop still classed unknown fires; a 3 h planned stop does not', async () => {
    const unknown = await env.stopEvent(env.world.unitA2, 400, 250, {
      scheduleClass: 'unknown',
    });
    const planned = await env.stopEvent(env.world.unitA2, 240, 60, {
      scheduleClass: 'planned',
    });
    await env.triggers().evaluate(env.world.tenantA, unknown);
    await env.triggers().evaluate(env.world.tenantA, planned);
    expect((await durationOf(unknown))[0]?.detail).toMatchObject({
      scheduleClass: 'unknown',
    });
    expect(await durationOf(planned)).toEqual([]);
  });
});
