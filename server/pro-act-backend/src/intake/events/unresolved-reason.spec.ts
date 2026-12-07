import { deliveredReasonOf, unresolvedReason } from './unresolved-reason';

/** PI and MQTT park a reason token the code library lacks (integration audit 19 Oct 2026). */
describe('unresolved reason quarantine', () => {
  const unresolved = {
    code: 'CODE_UNRESOLVED',
    field: 'reason',
    message: 'No reason code matches SCREEN-CHANGE',
  };

  it('parks the delivered token under any of its attribute names', () => {
    const digital = { Name: 'SCREEN-CHANGE', Value: 61, IsSystem: false };
    expect(
      unresolvedReason(
        [unresolved],
        deliveredReasonOf({ ReasonCode: digital }),
      ),
    ).toEqual({
      errorCode: 'unknown_code',
      detail: {
        reason: unresolved.message,
        field: 'reason',
        delivered: digital,
      },
    });
    expect(
      unresolvedReason(
        [unresolved],
        deliveredReasonOf({ 'Reason Code': 'MECH-99' }),
      )?.detail.delivered,
    ).toBe('MECH-99');
  });

  it('parks a null token when no reason attribute was delivered', () => {
    expect(unresolvedReason([unresolved], deliveredReasonOf({}))).toEqual({
      errorCode: 'unknown_code',
      detail: { reason: unresolved.message, field: 'reason', delivered: null },
    });
  });

  it('parks nothing when every code resolved', () => {
    expect(
      unresolvedReason([], deliveredReasonOf({ ReasonCode: 'MECH-01' })),
    ).toBeNull();
  });
});
