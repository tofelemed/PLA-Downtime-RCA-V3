import {
  assertCostCurrency,
  parseRcaPolicy,
  RCA_POLICY_DEFAULT,
} from './rca-policy';

/** Review focus 5: a policy row written with IRR after the migration ran (e.g. an old worker during the deploy). */
describe('RCA policy money limit, USD only (owner decision 9)', () => {
  it('a stored RCA policy with an IRR cost limit parses with the cost trigger off', () => {
    expect(
      parseRcaPolicy({
        ...RCA_POLICY_DEFAULT,
        costThreshold: 6_000_000_000,
        costCurrency: 'IRR',
      }),
    ).toMatchObject({ costThreshold: null, costCurrency: null });
  });

  it('a 10,000 USD limit stays; a limit without USD is refused for a new version', () => {
    const usd = parseRcaPolicy({
      ...RCA_POLICY_DEFAULT,
      costThreshold: 10_000,
      costCurrency: 'USD',
    });
    expect(usd).toMatchObject({ costThreshold: 10_000, costCurrency: 'USD' });
    expect(() => assertCostCurrency({ ...usd, costCurrency: null })).toThrow(
      'costCurrency is required',
    );
  });

  it('any other stored currency switches the trigger off too, never a throw', () => {
    expect(
      parseRcaPolicy({
        ...RCA_POLICY_DEFAULT,
        costThreshold: 9000,
        costCurrency: 'EUR',
      }),
    ).toMatchObject({ costThreshold: null, costCurrency: null });
  });
});
