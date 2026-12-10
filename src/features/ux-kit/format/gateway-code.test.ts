import { describe, expect, it } from 'vitest';
import { codeFromName, nameWithFollowingCode, needsTypedCode } from './gateway-code';

/** The backend DTO patterns the proposed codes go to (server/pro-act-backend/src/v2/**). */
const REASON_CODE = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,49}$/; // code-libraries/code-v2.dto.ts
const STREAM_CODE = /^[A-Za-z0-9_.-]{1,64}$/; // plant-model/unit-stream-v2.dto.ts
const GATEWAY_ALIAS = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/; // intake/code-alias-v2.dto.ts, gateway unit codes
const MAX_50 = /^.{1,50}$/; // assets, products, failure dictionary (MaxLength 50); RCA library (MaxLength 100)

const NAMES = ['HDPE Extruder 3', '  Mixer / feed (A)  ', 'Line.2_b:x', '-.Leading junk', 'Trailing: ', 'x'.repeat(60), '_A', 'Pump-٣ 7', ':Seal: leak:'];

describe('gateway code prefilled from the name (owner 10 Dec, B5; review round 4)', () => {
  it('turns a name into a code: upper case, runs of other characters as one dash, at most 50', () => {
    expect(codeFromName('HDPE Extruder 3')).toBe('HDPE-EXTRUDER-3');
    expect(codeFromName('  Mixer / feed (A)  ')).toBe('MIXER-FEED-A');
    expect(codeFromName('Line.2_b:x')).toBe('LINE.2_B:X');
    expect(codeFromName('x'.repeat(60))).toHaveLength(50);
    expect(codeFromName('')).toBe('');
  });

  it('starts and ends with a letter or digit', () => {
    expect(codeFromName('-.Leading junk')).toBe('LEADING-JUNK');
    expect(codeFromName('_A')).toBe('A');
    expect(codeFromName(':Seal: leak:')).toBe('SEAL:-LEAK');
  });

  it('leaves out ":" where the target refuses it (unit streams)', () => {
    expect(codeFromName('Line.2_b:x', { colon: false })).toBe('LINE.2_B-X');
  });

  it.each(NAMES)('every target pattern accepts the code proposed from %j', (name) => {
    const withColon = codeFromName(name);
    expect(withColon).toMatch(REASON_CODE);
    expect(withColon).toMatch(MAX_50);
    const noColon = codeFromName(name, { colon: false });
    expect(noColon).toMatch(STREAM_CODE);
    expect(noColon).toMatch(GATEWAY_ALIAS);
  });

  it('a name with no Latin letter or digit gives no code, and the field asks for one', () => {
    expect(codeFromName('پمپ تغذیه')).toBe('');
    expect(needsTypedCode({ name: 'پمپ تغذیه', code: '' })).toBe(true);
    expect(needsTypedCode({ name: 'پمپ تغذیه', code: 'P1' })).toBe(false);
    expect(needsTypedCode({ name: '', code: '' })).toBe(false);
    expect(needsTypedCode({ name: 'Pump', code: '' })).toBe(false);
  });

  it('the code follows the name while it is empty or still the one the name gave', () => {
    expect(nameWithFollowingCode({ code: '', name: '' }, 'Mixer')).toEqual({ name: 'Mixer', code: 'MIXER' });
    expect(nameWithFollowingCode({ code: 'MIXER', name: 'Mixer' }, 'Mixer 2')).toEqual({ name: 'Mixer 2', code: 'MIXER-2' });
    expect(nameWithFollowingCode({ code: '', name: '' }, 'A:B', { colon: false })).toEqual({ name: 'A:B', code: 'A-B' });
  });

  it('a code the user typed is never replaced', () => {
    expect(nameWithFollowingCode({ code: 'MX1', name: 'Mixer' }, 'Mixer 2')).toEqual({ name: 'Mixer 2' });
  });
});
