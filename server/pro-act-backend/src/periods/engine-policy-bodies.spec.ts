import { OEE_POLICY_DEFAULT, parseOeePolicy } from './engine-policy-bodies';

const UNREAD_KEYS = [
  'idealTimeWeighting',
  'maxUnknownShare',
  'reconciledOeeTileEnabled',
  'streamCombinationRule',
] as const;

describe('oee_policy body after P6 (C07, D-P6-6)', () => {
  it('a stored v1 OEE body with the four unread fields still parses, and they are gone from the result', () => {
    const stored = {
      ...OEE_POLICY_DEFAULT,
      idealTimeWeighting: true,
      maxUnknownShare: 0,
      reconciledOeeTileEnabled: true,
      streamCombinationRule: 'per_product_and_combined_when_compatible',
    };
    const parsed = parseOeePolicy(stored);
    for (const key of UNREAD_KEYS) expect(parsed).not.toHaveProperty(key);
    expect(parseOeePolicy(OEE_POLICY_DEFAULT)).toEqual(parsed);
  });

  it('the seed default no longer carries the unread fields', () => {
    for (const key of UNREAD_KEYS)
      expect(OEE_POLICY_DEFAULT).not.toHaveProperty(key);
  });
});

describe('oee_policy transition allowance (5.1, decision 20)', () => {
  it('the seed default books transition time as a plan loss; a stored planned body still parses as planned', () => {
    expect(OEE_POLICY_DEFAULT.transitionAllowanceInPlan).toBe('loss');
    const stored = {
      ...OEE_POLICY_DEFAULT,
      transitionAllowanceInPlan: 'planned',
    };
    expect(parseOeePolicy(stored).transitionAllowanceInPlan).toBe('planned');
  });
});
