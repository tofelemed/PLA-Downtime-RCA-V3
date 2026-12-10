import { describe, expect, it } from 'vitest';
import { codeFromName, nameWithFollowingCode } from './gateway-code';

describe('gateway code prefilled from the name (owner 10 Dec, B5)', () => {
  it('turns a name into a code: upper case, runs of other characters as one dash, at most 50', () => {
    expect(codeFromName('HDPE Extruder 3')).toBe('HDPE-EXTRUDER-3');
    expect(codeFromName('  Mixer / feed (A)  ')).toBe('MIXER-FEED-A');
    expect(codeFromName('Line.2_b:x')).toBe('LINE.2_B:X');
    expect(codeFromName('x'.repeat(60))).toHaveLength(50);
    expect(codeFromName('')).toBe('');
  });

  it('the code follows the name while it is empty or still the one the name gave', () => {
    expect(nameWithFollowingCode({ code: '', name: '' }, 'Mixer')).toEqual({ name: 'Mixer', code: 'MIXER' });
    expect(nameWithFollowingCode({ code: 'MIXER', name: 'Mixer' }, 'Mixer 2')).toEqual({ name: 'Mixer 2', code: 'MIXER-2' });
  });

  it('a code the user typed is never replaced', () => {
    expect(nameWithFollowingCode({ code: 'MX1', name: 'Mixer' }, 'Mixer 2')).toEqual({ name: 'Mixer 2' });
  });
});
