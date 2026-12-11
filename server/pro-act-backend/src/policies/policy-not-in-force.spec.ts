import { EntityManager } from 'typeorm';
import { policyNotInForce } from './policy-not-in-force';

const AT = new Date('2026-11-11T02:30:00Z');
const FROM = new Date('2026-12-11T06:47:00Z');

const refusal = async (rows: unknown[]) => {
  const manager = { query: () => Promise.resolve(rows) };
  const error = await policyNotInForce(manager as unknown as EntityManager, {
    tenantId: 't',
    unitId: 'u',
    kind: 'oee_policy',
    at: AT,
  });
  expect(error.getStatus()).toBe(422);
  return error.getResponse() as {
    code: string;
    message: string;
    details: object;
  };
};

describe('policyNotInForce: why a rule does not answer for a date', () => {
  it('no approved version at all: not configured, sign one off', async () => {
    const body = await refusal([{ versions: 0, from: null, zone: null }]);
    expect(body.code).toBe('POLICY_NOT_APPROVED');
    expect(body.message).toBe(
      'OEE rules is not configured: no approved version is in force. Sign off a version in Plant settings.',
    );
    expect(body.details).toEqual({ kind: 'oee_policy', unitId: 'u' });
  });

  it('an approved version that starts later: the rule and from when it applies, on the plant clock', async () => {
    const body = await refusal([
      { versions: 1, from: FROM, zone: 'Asia/Tehran' },
    ]);
    expect(body.code).toBe('POLICY_NOT_APPROVED');
    expect(body.message).toBe(
      'OEE rules: the approved version applies from 11 Dec 2026, 10:17, so it does not cover 11 Nov 2026, 06:00.',
    );
    expect(body.message).not.toMatch(/not configured|sign off/i);
    expect(body.details).toEqual({
      kind: 'oee_policy',
      unitId: 'u',
      requestedAt: AT.toISOString(),
      appliesFrom: FROM.toISOString(),
    });
  });

  it('approved versions that all ended before the date: none covers it; a plant without a zone reads UTC', async () => {
    const body = await refusal([{ versions: 2, from: null, zone: null }]);
    expect(body.message).toBe(
      'OEE rules: no approved version covers 11 Nov 2026, 02:30.',
    );
    expect(body.details).toMatchObject({ appliesFrom: null });
  });
});
