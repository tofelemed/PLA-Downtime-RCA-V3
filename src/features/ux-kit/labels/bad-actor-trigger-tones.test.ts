import { describe, expect, it } from 'vitest';
import { toneOf } from '../status-tone';
import { BAD_ACTOR_TRIGGER_TONES } from './status-tones';

describe('bad-actor trigger tones (page 21 ruling 21.6)', () => {
  it('a firing or a figure over the limit is a warning (it recommends, never an alarm); below and off are neutral', () => {
    expect(BAD_ACTOR_TRIGGER_TONES).toEqual({ fired: 'warning', over_threshold: 'warning', below: 'neutral', off: 'neutral' });
    expect(Object.values(BAD_ACTOR_TRIGGER_TONES)).not.toContain('danger');
    expect(toneOf(BAD_ACTOR_TRIGGER_TONES, 'something_new')).toBe('neutral');
  });
});
