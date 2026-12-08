import { isGuidePeriods } from './step-plan';

describe('Marun plan step (4.11b)', () => {
  it('the guide plan is two shifts of 336 t; the older 3 × 224 t version needs a new version', () => {
    expect(isGuidePeriods([{ target: '336' }, { target: '336.000' }])).toBe(
      true,
    );
    expect(
      isGuidePeriods([{ target: '224' }, { target: '224' }, { target: '224' }]),
    ).toBe(false);
  });
});
