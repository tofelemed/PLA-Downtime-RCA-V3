import { A, B } from './support/actuals-world';
import {
  DECLARED_FIGURES,
  DECLARED_POLICY,
  declareLoss,
  unitLossPolicy,
} from './support/declared-reconciliation-kit';
import { ReconciliationWorld } from './support/reconciliation-world';

interface AggregateBody {
  metric: string;
  value: string | null;
}

interface OeeBody {
  data: {
    label: string;
    total: AggregateBody[];
    declaredUnitIds: string[];
    readingsLabel: string | null;
  };
}

/**
 * Owner decision 2026-12-08 on real Postgres: a unit that declares its losses but has meter readings (unit A1, an
 * output event of 850 t on shift A) shows operational OEE, labelled "from meter readings"; its losses stay
 * declared. A computed unit (A2) carries no label. Test data only.
 */
describe('declared unit with meter readings shows OEE (owner 2026-12-08)', () => {
  const env = new ReconciliationWorld();
  const window = `from=${encodeURIComponent(A)}&to=${encodeURIComponent(B)}`;
  const oee = async (query: string) =>
    (
      (await env.get(`reports/oee?${window}${query}`).expect(200))
        .body as OeeBody
    ).data;
  const valueOf = (body: OeeBody['data'], metric: string) =>
    body.total.find((t) => t.metric === metric)?.value ?? null;

  beforeAll(async () => {
    await env.start();
    await unitLossPolicy(env, {
      unit: env.world.unitA1,
      version: 1,
      body: DECLARED_POLICY,
    });
    await declareLoss(env, A, B, { declaredFigures: DECLARED_FIGURES });
    await env.recompute(env.periodA1);
  });
  afterAll(() => env.stop());

  it('the declared unit has its run on the declared basis and shows operational OEE from its readings', async () => {
    const [run] = await env.rows<{ loss_basis: string }>(
      `SELECT r."loss_basis" FROM "calculation_runs" r
         JOIN "accounting_revisions" ar ON ar."current_run_id" = r."id" WHERE ar."period_id" = $1`,
      [env.periodA1],
    );
    expect(run.loss_basis).toBe('declared');
    const body = await oee(`&unitIds=${env.world.unitA1}`);
    expect(body.label).toBe('Operational OEE (ISO 22400)');
    expect(body.declaredUnitIds).toEqual([env.world.unitA1]);
    expect(body.readingsLabel).toBe('from meter readings');
    expect(valueOf(body, 'oee')).not.toBeNull();
    expect(valueOf(body, 'availability')).not.toBeNull();
  });

  it('a computed unit carries no readings label', async () => {
    const body = await oee(`&unitIds=${env.world.unitA2}`);
    expect(body.declaredUnitIds).toEqual([]);
    expect(body.readingsLabel).toBeNull();
  });

  it.each(['monthly-scorecard', 'rate-loss'])(
    '%s names the declared unit and carries the readings label (P5 follow-up)',
    async (report) => {
      const read = async (unit: string) =>
        (
          (
            await env
              .get(`reports/${report}?${window}&unitIds=${unit}`)
              .expect(200)
          ).body as {
            data: Pick<OeeBody['data'], 'declaredUnitIds' | 'readingsLabel'>;
          }
        ).data;
      const declared = await read(env.world.unitA1);
      expect(declared.declaredUnitIds).toEqual([env.world.unitA1]);
      expect(declared.readingsLabel).toBe('from meter readings');
      const computed = await read(env.world.unitA2);
      expect(computed.declaredUnitIds).toEqual([]);
      expect(computed.readingsLabel).toBeNull();
    },
  );
});
