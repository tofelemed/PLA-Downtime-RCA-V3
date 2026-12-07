import { describe, expect, it } from 'vitest';
import type { PickableCode } from '@/features/ux-kit/reason-code-picker/reason-code-options';
import { usablePickerCodes } from './usable-reason-codes';

const code = (id: string, parentId: string | null = null, active = true): PickableCode => ({ id, code: id.toUpperCase(), name: id, parentId, path: id, active });

const LIBRARY = [code('mech'), code('mech-vibration', 'mech'), code('mech-old', 'mech', false), code('mech-new', 'mech'), code('elec')];

/** D-P7-5: the picker offers the codes the server lists as usable at the event start, under their groups. */
describe('usable reason codes in the picker (7.6)', () => {
  it('keeps the usable leaves and the groups above them, nothing else', () => {
    const usable = [code('mech-vibration', 'mech')];
    expect(usablePickerCodes(LIBRARY, usable).map((c) => c.id)).toEqual(['mech', 'mech-vibration']);
  });

  it('a usable code the library has not loaded yet is still offered', () => {
    expect(usablePickerCodes([], [code('elec')]).map((c) => c.id)).toEqual(['elec']);
  });
});
