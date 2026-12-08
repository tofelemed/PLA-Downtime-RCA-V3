import { consolidateSiteLoss, SiteLossRow } from './site-consolidation';

/**
 * SME E2 / Q13: reactor R feeds extruder X (the site boundary). R's 7 h stop is R's own loss (impact,
 * 7 h × 30 t/h = 210 t) and starves X for 2 h (40 t, charged to R); X also lost 15 t to its own trip.
 * The site loses 55 t — R's 210 t is not added again — of which 40 t originate in R.
 */
const rows: SiteLossRow[] = [
  {
    unitId: 'R',
    originUnitId: 'R',
    uom: 't',
    quantity: '210',
    lines: 1,
    upstream: true,
    countsInPlantTotal: false,
  },
  {
    unitId: 'X',
    originUnitId: 'R',
    uom: 't',
    quantity: '40',
    lines: 1,
    upstream: false,
    countsInPlantTotal: true,
  },
  {
    unitId: 'X',
    originUnitId: 'X',
    uom: 't',
    quantity: '15',
    lines: 2,
    upstream: false,
    countsInPlantTotal: true,
  },
];

describe('site-boundary consolidation (SME E2 / Q13)', () => {
  it('adds only the boundary units, attributed to the origin of each loss', () => {
    const view = consolidateSiteLoss(rows);
    expect(view.boundaryUnitIds).toEqual(['X']);
    expect(view.upstreamUnitIds).toEqual(['R']);
    expect(view.siteTotals).toEqual([{ uom: 't', quantity: '55' }]);
    expect(view.byOrigin).toEqual([
      { originUnitId: 'R', uom: 't', quantity: '40', lines: 1 },
      { originUnitId: 'X', uom: 't', quantity: '15', lines: 2 },
    ]);
  });

  it("keeps every unit's own loss as its impact", () => {
    expect(consolidateSiteLoss(rows).unitImpact).toEqual([
      { unitId: 'R', uom: 't', quantity: '210', upstream: true },
      { unitId: 'X', uom: 't', quantity: '55', upstream: false },
    ]);
  });

  it('a stop the buffer absorbed costs the site nothing', () => {
    const view = consolidateSiteLoss([rows[0]]);
    expect(view.siteTotals).toEqual([]);
    expect(view.unitImpact).toHaveLength(1);
  });
});

/** P5 Task 5.7b (F02): the site boundary is the "Counts in plant total" flag, one rule with the plant totals (5.7a). */
describe('site boundary = counts in plant total (5.7b, F02)', () => {
  const row = (
    unitId: string,
    flags: { upstream: boolean; counts: boolean },
  ): SiteLossRow => ({
    unitId,
    originUnitId: unitId,
    uom: 't',
    quantity: '10',
    lines: 1,
    upstream: flags.upstream,
    countsInPlantTotal: flags.counts,
  });

  it('a unit with only an alternate route stays in the site total; a unit flagged off is left out (F02)', () => {
    const view = consolidateSiteLoss([
      row('ext1', { upstream: false, counts: true }),
      row('poly1', { upstream: false, counts: false }),
    ]);
    expect(view.boundaryUnitIds).toEqual(['ext1']);
    expect(view.siteTotals).toEqual([{ uom: 't', quantity: '10' }]);
  });

  it('a counted unit with an outgoing feed route still adds to the site; upstreamUnitIds only informs', () => {
    const view = consolidateSiteLoss([
      row('dry1', { upstream: true, counts: true }),
      row('ext1', { upstream: false, counts: true }),
    ]);
    expect(view.boundaryUnitIds).toEqual(['dry1', 'ext1']);
    expect(view.upstreamUnitIds).toEqual(['dry1']);
    expect(view.siteTotals).toEqual([{ uom: 't', quantity: '20' }]);
  });
});
