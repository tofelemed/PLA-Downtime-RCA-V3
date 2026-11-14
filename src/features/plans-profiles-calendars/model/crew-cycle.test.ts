import { describe, expect, it } from 'vitest';
import { cycleOf, cycleText, cycleWords } from './crew-cycle';

describe('crew cycle words (page 52 ruling 11)', () => {
  it('reads a cycle as words, a day off as "off"; the typed form is unchanged', () => {
    expect(cycleWords(['A', 'B', 'C'])).toBe('A, B, C');
    expect(cycleWords(['A', null])).toBe('A, off');
    expect(cycleText(cycleOf('A,-,B'))).toBe('A,-,B');
  });
});
