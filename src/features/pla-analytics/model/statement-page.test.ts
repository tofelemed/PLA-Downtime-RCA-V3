import { describe, expect, it } from 'vitest';
import { windowGrainText } from './statement-page';

describe('windowGrainText (P4 4.8)', () => {
  it('names the window grain in words', () => {
    expect(windowGrainText('mixed')).toBe('Mixed: some periods per shift, some per day');
    expect(windowGrainText('day')).toBe('Per day');
    expect(windowGrainText('shift')).toBe('Per shift');
    expect(windowGrainText(null)).toBeNull();
    expect(windowGrainText(undefined)).toBeNull();
  });
});
