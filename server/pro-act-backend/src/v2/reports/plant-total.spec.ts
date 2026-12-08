import { plantTotalOf, totalScopeOf, totalUnitsOf } from './plant-total';
import { ReportScope } from './report-scope';

const u = (id: string, countsInPlantTotal: boolean) => ({
  id,
  countsInPlantTotal,
});

describe('plant total units (5.7a, F01, decision 19)', () => {
  it('sums only flagged units; one unit or no flagged unit sums them all (review focus 2)', () => {
    expect(totalUnitsOf([u('poly1', false), u('ext1', true)])).toEqual({
      unitIds: ['ext1'],
      basis: 'flagged',
    });
    expect(totalUnitsOf([u('poly1', false)])).toEqual({
      unitIds: ['poly1'],
      basis: 'all_selected',
    });
    expect(totalUnitsOf([u('poly1', false), u('dry1', false)])).toEqual({
      unitIds: ['poly1', 'dry1'],
      basis: 'all_selected',
    });
    expect(totalUnitsOf([u('ext1', true)])).toEqual({
      unitIds: ['ext1'],
      basis: 'all_selected',
    });
    expect(totalUnitsOf([])).toEqual({ unitIds: [], basis: 'all_selected' });
  });

  it('the plant total names the counted units, the units left out, the basis, counted feeds (S-c) and the left-out units upstream', () => {
    const scope = {
      unitIds: ['ext1', 'poly1', 'bag1'],
      totalUnitIds: ['ext1'],
      totalBasis: 'flagged',
      countedFeedsCounted: [],
      upstreamUnitIds: ['poly1'],
    } as unknown as ReportScope;
    expect(plantTotalOf(scope)).toEqual({
      countedUnitIds: ['ext1'],
      leftOutUnitIds: ['poly1', 'bag1'],
      basis: 'flagged',
      countedFeedsCounted: [],
      upstreamUnitIds: ['poly1'],
    });
  });

  it('the total scope reads only the counted units and keeps the rest of the scope', () => {
    const scope = {
      tenantId: 't1',
      unitIds: ['ext1', 'poly1'],
      totalUnitIds: ['ext1'],
    } as unknown as ReportScope;
    expect(totalScopeOf(scope)).toMatchObject({
      tenantId: 't1',
      unitIds: ['ext1'],
      totalUnitIds: ['ext1'],
    });
  });
});
