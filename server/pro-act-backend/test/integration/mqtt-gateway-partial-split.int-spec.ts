import { TOPIC } from '../fixtures/mqtt/gateway';
import { MasterDataCodeResolverService } from '../../src/intake/events/master-data-code-resolver.service';
import { A, B } from './support/actuals-world';
import { AccountingWorld } from './support/accounting-world';
import { insertCadenceRows } from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { ErrorBody, json } from './support/v2-event-client';

const DAILY = 'pla:MRN-HDPE-EXT1-PLA-20261104-DAILY';

interface EventView {
  id: string;
  states: { coding: string };
  reasonCodeId: string | null;
  reasonWeights: Array<{ reasonCodeId: string; weight: string }> | null;
  uncodedShare: string | null;
}

/**
 * P5 5.14 (decision 15), isolated test DB: a PLA message whose reason split leaves part of the shortfall uncoded
 * prefills the resolved weights with no reason code, so the loss stays uncoded and the event read shows the uncoded
 * share; a person must still save 100 % (REASON_WEIGHTS_SUM otherwise), and completing the split codes the event.
 * The cases build on each other in order. Test data only.
 */
describe('MQTT gateway partial PLA reason split (5.14)', () => {
  const env = new GatewayWorld();

  beforeAll(() => env.start(), 600_000);
  afterAll(() => env.stop());

  async function view(eventRowId: string): Promise<EventView> {
    return json<EventView>(
      await env.get(`production-events/${eventRowId}`).expect(200),
    );
  }

  async function daily(): Promise<string> {
    const [row] = await env.events(DAILY);
    return row.id;
  }

  async function saveWeights(
    eventRowId: string,
    percents: [string, number][],
    status: number,
  ) {
    const omid = await env.unitUser(env.extruder1);
    const current = await env.get(`production-events/${eventRowId}`, omid);
    return env
      .patch(
        `production-events/${eventRowId}`,
        {
          reasonWeights: percents.map(([code, percent]) => ({
            reasonCodeId: env.reasons[code],
            percent,
          })),
        },
        String(current.headers.etag),
        omid,
      )
      .expect(status);
  }

  it('sample 2 prefills two reasons, stays uncoded and shows uncodedShare 0.15', async () => {
    await env.deliver(TOPIC.pla, env.fresh(2));
    const id = await daily();
    expect(await view(id)).toMatchObject({
      states: expect.objectContaining({ coding: 'uncoded' }) as unknown,
      reasonCodeId: null,
      uncodedShare: '0.15000000',
      reasonWeights: [
        expect.objectContaining({
          reasonCodeId: env.reasons['FEED-STARVED'],
          weight: '0.50000000',
        }),
        expect.objectContaining({
          reasonCodeId: env.reasons['PROC-SCREEN'],
          weight: '0.35000000',
        }),
      ],
    });
    expect((await env.codings(id)).map((row) => row.author_id)).toEqual([null]);
  });

  it('a person saving 50 % + 35 % is refused with REASON_WEIGHTS_SUM; the prefill is unchanged', async () => {
    const id = await daily();
    const refused = await saveWeights(
      id,
      [
        ['FEED-STARVED', 50],
        ['PROC-SCREEN', 35],
      ],
      422,
    );
    expect(json<ErrorBody>(refused).code).toBe('REASON_WEIGHTS_SUM');
    expect((await view(id)).uncodedShare).toBe('0.15000000');
  });

  it('a person completing the split (MECH-VIBRATION 15 %) codes the event; nothing stays uncoded', async () => {
    const id = await daily();
    await saveWeights(
      id,
      [
        ['FEED-STARVED', 50],
        ['PROC-SCREEN', 35],
        ['MECH-VIBRATION', 15],
      ],
      200,
    );
    expect(await view(id)).toMatchObject({
      states: expect.objectContaining({ coding: 'coded' }) as unknown,
      reasonCodeId: env.reasons['FEED-STARVED'],
      uncodedShare: null,
    });
  });

  it('review focus 3: PROC-SCREEN not in the plant tree — FEED-STARVED 0.5 prefilled, uncodedShare 0.5, the code kept in the split fact, no exception (T14.2)', async () => {
    const eventId = 'MRN-HDPE-EXT1-PLA-20261104-DAILY-B';
    await env.rows(
      `UPDATE "reason_codes" SET "code" = $2, "name" = $2 WHERE "id" = $1`,
      [env.reasons['PROC-SCREEN'], 'PROC-SCREEN-RETIRED'],
    );
    // the library matches a code or a name; it is cached per plant for 60 s and the earlier cases loaded PROC-SCREEN
    const resolver: unknown = env.app.get(MasterDataCodeResolverService, {
      strict: false,
    });
    (resolver as { cache: Map<string, unknown> }).cache.clear();
    await env.deliver(TOPIC.pla, env.fresh(2, { event_id: eventId }));
    const [row] = await env.events(`pla:${eventId}`);
    expect(await view(row.id)).toMatchObject({
      states: expect.objectContaining({ coding: 'uncoded' }) as unknown,
      reasonCodeId: null,
      uncodedShare: '0.50000000',
      reasonWeights: [expect.objectContaining({ weight: '0.50000000' })],
    });
    expect(await env.latestSourceFacts(row.id)).toMatchObject({
      reasonSplit: expect.arrayContaining([
        expect.objectContaining({ reasonCode: 'PROC-SCREEN' }),
      ]) as unknown,
    });
    expect(await env.openExceptions('unknown_code')).toEqual([]);
  });
});

const POLICY = {
  lossBasis: 'declared',
  targetSource: 'declared',
  stopsCrossCheck: false,
  identityTolerance: 0,
};
const CADENCE_FROM = '2027-02-01';
const CODE_FROM = '2027-01-01T00:00:00Z';

/**
 * P5 5.14 (decision 15) through a declared calculation run: a 54 t shortfall carrying a stored partial split books
 * shortfall × weight per reason and leaves the uncoded rest in the residual, never 54 t through a reason code. The
 * partial is stored by SQL, as only the gateway writes one. Test data only.
 */
describe('declared run of a partial reason split (5.14)', () => {
  const env = new AccountingWorld();
  let periodId = '';
  let lossId = '';

  beforeAll(async () => {
    await env.start();
    const unit = env.world.unitA2;
    await env.approvedPlan(unit);
    await env.materialize([unit]);
    periodId = await env.periodId(unit, A);
    for (const reason of [env.world.reasonR1, env.world.reasonR2]) {
      await env.newCodeVersion(
        reason,
        { oeeComponent: 'availability' },
        CODE_FROM,
      );
    }
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, 1, $3::jsonb, '2026-01-01T00:00:00Z', now())`,
      [env.world.tenantA, unit, JSON.stringify(POLICY)],
    );
    await insertCadenceRows(env, unit, [
      { fromDate: CADENCE_FROM, grain: 'shift' },
    ]);
    const created = await env
      .post('production-events', {
        unitId: unit,
        startTime: A,
        endTime: B,
        physicalType: 'production_loss',
        declaredFigures: {
          planned: 120,
          actual: 66,
          shortfall: 54,
          uom: 't',
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    lossId = (created.body as { id: string }).id;
    await env.settle();
  }, 600_000);
  afterAll(() => env.stop());

  async function storePartial(weights: string[]): Promise<void> {
    const reasons = [env.world.reasonR1, env.world.reasonR2];
    await env.rows(
      `UPDATE "production_events" SET "reason_code_id" = NULL, "reason_weights" = $2::jsonb WHERE "id" = $1`,
      [
        lossId,
        JSON.stringify(
          weights.map((weight, i) => ({ reasonCodeId: reasons[i], weight })),
        ),
      ],
    );
    await env.recompute(periodId);
    await env.settle();
  }

  it('0.5 + 0.35 books 27 t + 18.9 t and leaves 8.1 t unaccounted', async () => {
    await storePartial(['0.50000000', '0.35000000']);
    const body = await env.accounting(periodId);
    const lines = body.data.lines.filter((l) => l.kind !== 'residual');
    // line order is not part of the contract
    expect(lines.map((l) => l.quantity).sort()).toEqual(['18.9', '27']);
    expect(env.totals(body, 'plan')).toMatchObject({
      gap: '54',
      attributed: '45.9',
      residual: '8.1',
    });
  });

  it('one stored 0.5 weight and no reasonCodeId books 27 t and leaves 27 t (T14.1)', async () => {
    await storePartial(['0.50000000']);
    const body = await env.accounting(periodId);
    const lines = body.data.lines.filter((l) => l.kind !== 'residual');
    expect(lines.map((l) => l.quantity)).toEqual(['27']);
    expect(env.totals(body, 'plan')).toMatchObject({ residual: '27' });
  });
});
