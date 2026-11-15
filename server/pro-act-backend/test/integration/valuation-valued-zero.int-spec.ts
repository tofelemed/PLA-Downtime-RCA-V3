import { ValuationWorld } from './support/valuation-world';

interface ValueCell {
  currency: string;
  amount: string | null;
  status: string;
  zeroReason: string | null;
}

interface AttributedBody {
  valuationView: string;
  items: Array<{ status: string; values?: ValueCell[] }>;
}

interface StoredCell {
  view: string;
  currency: string;
  status: string;
  amount: string | null;
  zero_reason: string | null;
}

/**
 * Owner decision D30 on real Postgres: under the v3 policy a stop whose product's approved demand status says
 * demand was not constrained is a valued zero (SME V3). Its run rows and, once approved, its approved rows store
 * `zero_reason = demand_not_constrained`, and the event's attributed losses send the reason with the zero. Test
 * data only; the fixed 2027 test days.
 */
describe('a valued zero says why (owner D30)', () => {
  const env = new ValuationWorld();
  let stopId = '';

  const usdOf = async (): Promise<ValueCell | undefined> => {
    const body = (
      await env.get(`production-events/${stopId}/attributed-losses`).expect(200)
    ).body as AttributedBody;
    expect(body.valuationView).toBe('economic_impact');
    return body.items[0].values?.find((v) => v.currency === 'USD');
  };

  beforeAll(async () => {
    await env.start();
    const [slice] = await env.rows<{ product_id: string }>(
      `SELECT product_id FROM period_product_slices WHERE period_id = $1 AND superseded_at IS NULL`,
      [env.periodA1],
    );
    const [policy] = (
      (await env.get('valuation-policies').expect(200)).body as {
        items: Array<{ id: string }>;
      }
    ).items;
    await env
      .post(`valuation-policies/${policy.id}/approve`, {}, env.financeApprover)
      .expect(200);
    await env.valuationRate({
      profileId: env.profileId,
      basis: 'contribution_margin',
      value: '300',
      currency: 'USD',
    });
    const created = await env
      .post(
        'demand-statuses',
        {
          productId: slice.product_id,
          status: 'not_constrained',
          evidence: 'Stock served every March order (test data)',
          effectiveFrom: '2027-03-01T00:00:00Z',
          effectiveTo: '2027-04-01T00:00:00Z',
        },
        env.finance,
      )
      .expect(201);
    await env
      .post(
        `demand-statuses/${(created.body as { id: string }).id}/approve`,
        {},
        env.financeApprover,
      )
      .expect(200);
    await env.settle();
    const [stop] = await env.rows<{ cause_event_id: string }>(
      `SELECT cause_event_id FROM loss_lines
        WHERE period_id = $1 AND ledger = 'plan' AND kind = 'availability' AND cause_event_id IS NOT NULL
        LIMIT 1`,
      [env.periodA1],
    );
    stopId = stop.cause_event_id;
  });
  afterAll(() => env.stop());

  it('the current run stores the economic valued zero with its reason; other views store none', async () => {
    const cells = await env.rows<StoredCell>(
      `SELECT lv.view::text AS view, lv.currency, lv.status::text AS status, lv.amount::text AS amount, lv.zero_reason
         FROM loss_line_valuations lv
         JOIN loss_lines l ON l.id = lv.loss_line_id
         JOIN accounting_revisions ar ON ar.current_run_id = lv.run_id
        WHERE ar.period_id = $1 AND l.cause_event_id = $2 AND l.ledger = 'plan'
        ORDER BY lv.view, lv.currency`,
      [env.periodA1, stopId],
    );
    const economic = cells.filter((c) => c.view === 'economic_impact');
    expect(economic.length).toBeGreaterThan(0);
    for (const cell of economic) {
      expect(cell).toMatchObject({
        status: 'valued',
        zero_reason: 'demand_not_constrained',
      });
      expect(Number(cell.amount)).toBe(0);
    }
    const margin = cells.find(
      (c) => c.view === 'contribution_margin' && c.currency === 'USD',
    );
    expect(margin?.zero_reason).toBeNull();
    expect(Number(margin?.amount)).toBeGreaterThan(0);
  });

  it('the event’s attributed losses send the zero with its reason (provisional)', async () => {
    const usd = await usdOf();
    expect(usd).toMatchObject({
      status: 'valued',
      zeroReason: 'demand_not_constrained',
    });
    expect(Number(usd?.amount)).toBe(0);
  });

  it('approval copies the reason to the approved rows, and the read keeps it', async () => {
    const draft = await env.view();
    const candidate = draft.candidates.find((c) => c.causeEventId === stopId)!;
    await env
      .saveLines(draft, [{ action: 'accept', autoKey: candidate.autoKey }])
      .expect(200);
    const accepted = await env.view();
    const residual = accepted.slices[0].residual;
    if (residual !== null && Number(residual) > 0)
      await env
        .saveLines(accepted, [
          { action: 'accept', autoKey: candidate.autoKey },
          {
            action: 'manual',
            sliceId: accepted.slices[0].sliceId,
            kind: 'availability',
            quantity: residual,
            missingEvent: true,
            evidenceType: 'log',
            evidenceRef: 'shift log',
            reasonCodeId: env.reasonId,
          },
        ])
        .expect(200);
    await env.submit(await env.view()).expect(200);
    await env.approve(await env.view()).expect(200);
    const approved = await env.rows<StoredCell>(
      `SELECT av.view::text AS view, av.currency, av.status, av.amount::text AS amount, av.zero_reason
         FROM approved_loss_line_valuations av
         JOIN approved_loss_lines al ON al.id = av.approved_line_id
        WHERE al.period_id = $1 AND al.cause_event_id = $2 AND av.view = 'economic_impact'`,
      [env.periodA1, stopId],
    );
    expect(approved.length).toBeGreaterThan(0);
    expect(
      approved.every((c) => c.zero_reason === 'demand_not_constrained'),
    ).toBe(true);
    const usd = await usdOf();
    expect(usd).toMatchObject({ zeroReason: 'demand_not_constrained' });
  });
});
