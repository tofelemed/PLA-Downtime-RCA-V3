import { EntityManager } from 'typeorm';
import { LossLineDraft } from '../domain/accounting/accounting.types';
import { Dec } from '../domain/actuals/decimal';
import {
  DemandStatusSnapshot,
  ValuationContext,
} from '../domain/valuation/valuation.types';
import { LossLineValuation } from './entities/loss-line-valuation.entity';
import { valueRunLines, writeRunValuations } from './run-valuation';

const PROFILE = '11111111-1111-4111-8111-111111111111';
const PRODUCT = '44444444-4444-4444-8444-444444444444';
const SLICE = 'slice-1';
const T0 = new Date('2027-03-03T06:00:00Z');

const demand = (constrained: boolean): DemandStatusSnapshot => ({
  id: constrained ? 'demand-sold-out' : 'demand-slack',
  version: 1,
  productId: PRODUCT,
  constrained,
  from: '2027-03-01T00:00:00Z',
  to: '2027-04-01T00:00:00Z',
});

function context(constrained: boolean): ValuationContext {
  return {
    engineVersion: '2.9.0',
    policy: {
      id: 'policy-3',
      version: 3,
      approved: true,
      defaultBasis: 'economic_impact',
      timeBasisRule: 'exclusive',
      currencies: ['USD'],
      fxPolicy: 'none',
      independentImpactCodeIds: [],
      economic: {
        demandRule: 'demand_constrained_only',
        qualityDispositions: {},
        defaultQualityDisposition: null,
        manualLineHours: true,
      },
    },
    rates: [
      {
        id: 'rate-cm',
        version: 1,
        ownerId: PROFILE,
        basis: 'contribution_margin',
        value: '300',
        currency: 'USD',
        perUom: 't',
        from: '2027-01-01T00:00:00Z',
        to: null,
      },
    ],
    demand: [demand(constrained)],
  };
}

const stopLine: LossLineDraft = {
  ledger: 'plan',
  kind: 'availability',
  sliceId: SLICE,
  segmentStart: T0,
  segmentEnd: new Date(T0.getTime() + 3_600_000),
  quantity: new Dec(20),
  uom: 't',
  basis: 'planning_rate',
  rateVersionId: null,
  cause: null,
  scheduleClass: null,
  oeeComponent: 'availability',
  flags: [],
  evidence: [],
  autoKey: 'stop-1',
};

/** Writes one run line and returns the `loss_line_valuations` rows handed to the manager. */
async function writtenRows(
  constrained: boolean,
): Promise<Array<Partial<LossLineValuation>>> {
  const insert = jest.fn().mockResolvedValue(undefined);
  const manager = { insert } as unknown as EntityManager;
  const ctx = context(constrained);
  const owners = new Map([[SLICE, { profileId: PROFILE, productId: PRODUCT }]]);
  await writeRunValuations(
    manager,
    { tenantId: 'tenant-1', periodId: 'period-1', runId: 'run-1' },
    {
      lines: [stopLine],
      ids: ['line-1'],
      valuations: valueRunLines([stopLine], ctx, owners),
      context: ctx,
    },
  );
  const call = insert.mock.calls.find(
    ([target]: [unknown]) => target === LossLineValuation,
  ) as [unknown, Array<Partial<LossLineValuation>>];
  return call[1];
}

describe('run valuation rows: a valued zero stores its reason (owner D30)', () => {
  it('unconstrained demand: the economic row is a valued zero with `demand_not_constrained` (USD only)', async () => {
    const rows = await writtenRows(false);
    const economic = rows.filter((r) => r.view === 'economic_impact');
    expect(economic.map((r) => [r.currency, r.status, r.amount])).toEqual([
      ['USD', 'valued', '0'],
    ]);
    expect(
      economic.every((r) => r.zeroReason === 'demand_not_constrained'),
    ).toBe(true);
    // the other views value the tonnes as before and state no zero reason
    const margin = rows.find(
      (r) => r.view === 'contribution_margin' && r.currency === 'USD',
    );
    expect(margin).toMatchObject({ amount: '6000', zeroReason: null });
  });

  it('constrained demand: a lost sale is charged and no zero reason is stored', async () => {
    const rows = await writtenRows(true);
    const usd = rows.find(
      (r) => r.view === 'economic_impact' && r.currency === 'USD',
    );
    expect(usd).toMatchObject({
      status: 'valued',
      amount: '6000',
      zeroReason: null,
    });
    expect(rows.every((r) => r.currency === 'USD')).toBe(true);
    // 8.2a: the FX columns are gone, so no row names them
    expect(
      rows.some((r) => 'fxRateIds' in r || 'provisional' in r || 'native' in r),
    ).toBe(false);
  });
});
