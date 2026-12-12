import { contractSample } from '../../../test/fixtures/mqtt/gateway';
import { plaDeclaredFigures } from '../../intake/adapters/mqtt/gateway/handlers/pla-figures';
import { PlaDeclaredMessage } from '../../intake/adapters/mqtt/gateway/message-types/pla-declared';
import { GATEWAY_MESSAGE_TYPES } from '../../intake/adapters/mqtt/gateway/message-types/registry';
import { isDeclaredConfirmed as isFiguresConfirmed } from '../events/declared-figures';
import { isDeclaredConfirmed } from './declared-confirmation';

describe('isDeclaredConfirmed (D8)', () => {
  it('a feed event is confirmed only by a confirmed status', () => {
    expect(isDeclaredConfirmed('mqtt', 'CONFIRMED')).toBe(true);
    expect(isDeclaredConfirmed('mqtt', 'DETECTED')).toBe(false);
    expect(isDeclaredConfirmed('mqtt', null)).toBe(false);
  });

  it('a manual event is confirmed unless it states another status', () => {
    expect(isDeclaredConfirmed('manual', null)).toBe(true);
    expect(isDeclaredConfirmed('manual', 'CONFIRMED')).toBe(true);
    expect(isDeclaredConfirmed('manual', 'DETECTED')).toBe(false);
  });

  // I18: both readers of the confirmed statuses
  it('CORRECTED counts as confirmed; DETECTED and REPORTED do not', () => {
    expect(
      ['CONFIRMED', 'CORRECTED', 'DETECTED', 'REPORTED'].map((s) =>
        isDeclaredConfirmed('connector', s),
      ),
    ).toEqual([true, true, false, false]);
    expect(isDeclaredConfirmed('manual', 'CORRECTED')).toBe(true);
    // declared-figures.ts isDeclaredConfirmed(figures), imported as isFiguresConfirmed; figures of sample 3 with a
    // CORRECTED status (a stored status of the 1.0 feed; the flat OT format no longer sends it)
    const sample3 = GATEWAY_MESSAGE_TYPES.pla_declared.parse(
      contractSample(3),
    ) as PlaDeclaredMessage;
    const figures = {
      ...plaDeclaredFigures(sample3),
      sourceStatus: 'CORRECTED',
    };
    expect(isFiguresConfirmed(figures)).toBe(true);
  });
});
