import { describe, expect, it } from 'vitest';
import { MONTH_CLOSE_STATE_TONES } from './status-tones';

describe('month close state tones (page 37 ruling 11)', () => {
  it('open is neutral, the two signing steps are in progress, locked is done', () => {
    expect(MONTH_CLOSE_STATE_TONES).toEqual({
      open: 'neutral',
      quantities_closed: 'info',
      finance_signed_off: 'info',
      locked: 'success',
    });
  });
});
