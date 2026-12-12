import { describe, expect, it } from 'vitest';
import { hasReadingsOee, readingsNoteText } from './readings-note';

const name = (id: string) => ({ u1: 'Extruder1', u2: 'POLY1' })[id] ?? id;

describe('readings note (owner decision 2026-12-08)', () => {
  it('names one declared unit', () => {
    expect(readingsNoteText({ declaredUnitIds: ['u1'], readingsLabel: 'from declared production' }, name)).toBe('OEE from declared production for Extruder1 (declares its losses; the losses stay declared).');
  });

  it('names several declared units', () => {
    expect(readingsNoteText({ declaredUnitIds: ['u1', 'u2'], readingsLabel: 'from declared production' }, name)).toBe('OEE from declared production for Extruder1, POLY1 (declare their losses; the losses stay declared).');
  });

  it('says nothing without a declared unit or from an older server', () => {
    expect(readingsNoteText({ declaredUnitIds: [], readingsLabel: null }, name)).toBeNull();
    expect(readingsNoteText({}, name)).toBeNull();
    expect(readingsNoteText(undefined, name)).toBeNull();
  });

  it('has readings OEE only when the server labels declared units (P5 follow-up)', () => {
    expect(hasReadingsOee({ declaredUnitIds: ['u1'], readingsLabel: 'from declared production' })).toBe(true);
    expect(hasReadingsOee({ declaredUnitIds: [], readingsLabel: null })).toBe(false);
    expect(hasReadingsOee({})).toBe(false);
    expect(hasReadingsOee(undefined)).toBe(false);
  });
});
