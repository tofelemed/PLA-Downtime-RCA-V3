import { describe, expect, it } from 'vitest';
import { BUDGET_STATE_TONES } from './status-tones';

describe('uncertainty budget state tones (page 38 ruling 6)', () => {
  it('waiting and approved-not-yet-in-force are info, in force success, ended and rejected neutral', () => {
    expect(BUDGET_STATE_TONES).toEqual({ proposed: 'info', in_force: 'success', approved_future: 'info', ended: 'neutral', rejected: 'neutral' });
  });
});
