import { describe, expect, it } from 'vitest';
import { toneOf } from '../status-tone';
import { RCA_LESSON_STATUS_LABELS } from './rca-labels';
import { KNOWLEDGE_PUBLISH_TONES, RCA_LESSON_STATUS_TONES } from './status-tones';

describe('page 24: lesson and publication tones (rulings 8, 10)', () => {
  it('the lesson tones cover the three server values: verified practice success, caution warning, not verified neutral', () => {
    expect(Object.keys(RCA_LESSON_STATUS_TONES).sort()).toEqual(Object.keys(RCA_LESSON_STATUS_LABELS).sort());
    expect(RCA_LESSON_STATUS_TONES).toEqual({ verified_practice: 'success', caution: 'warning', unverified: 'neutral' });
  });

  it('a caution is never an alarm (D17), and an unknown lesson value is neutral', () => {
    expect(Object.values(RCA_LESSON_STATUS_TONES)).not.toContain('danger');
    expect(toneOf(RCA_LESSON_STATUS_TONES, null)).toBe('neutral');
  });

  it('published is info, unpublished neutral; neither is green', () => {
    expect(KNOWLEDGE_PUBLISH_TONES).toEqual({ published: 'info', unpublished: 'neutral' });
  });
});
