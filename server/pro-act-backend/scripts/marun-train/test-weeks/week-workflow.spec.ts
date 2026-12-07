import { certifyOutcome } from './week-workflow';

describe('test-weeks certify outcome (P4 review #5)', () => {
  it('counts 200 as created', () => {
    expect(certifyOutcome({ status: 200, body: {} }, '2026-11-01')).toBe(
      'created',
    );
  });

  it('counts 409 DAY_CERTIFIED as kept', () => {
    expect(
      certifyOutcome(
        { status: 409, body: { code: 'DAY_CERTIFIED' } },
        '2026-11-01',
      ),
    ).toBe('kept');
  });

  it.each(['IDEMPOTENCY_IN_PROGRESS', 'IDEMPOTENCY_MISMATCH', undefined])(
    'throws on any other 409 (%s)',
    (code) => {
      expect(() =>
        certifyOutcome({ status: 409, body: { code } }, '2026-11-02'),
      ).toThrow(/certify 2026-11-02/);
    },
  );
});
