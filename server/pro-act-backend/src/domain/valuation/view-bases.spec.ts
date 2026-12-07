import { viewBases } from './economic-view';

describe('viewBases (6.3b): the rate bases a valuation view prices', () => {
  it('contribution margin and standard cost price their own basis only', () => {
    expect(viewBases('contribution_margin')).toEqual(['contribution_margin']);
    expect(viewBases('standard_cost')).toEqual(['standard_cost']);
  });

  it('the economic view prices lost contribution first, then the product values of its parts', () => {
    const bases = viewBases('economic_impact');
    expect(bases[0]).toBe('contribution_margin');
    expect([...bases].sort()).toEqual([
      'contribution_margin',
      'disposal_cost',
      'downgrade_price_difference',
      'rework_cost',
      'salvage_value',
      'variable_cost',
    ]);
    expect(new Set(bases).size).toBe(bases.length);
  });
});
