import { describe, expect, it } from 'vitest';
import type { DeclaredFigures } from '@/api/v2/types/events';
import { declaredCreateFields, declaredPatchFields, declaredValuesOf, EMPTY_DECLARED } from './declared-form';
import { PRODUCTION_LOSS } from './production-loss';

const GATEWAY_FIGURES: DeclaredFigures = {
  planned: 672, actual: 618, shortfall: 54, uom: 't', measurementQuality: 'SUBSTITUTED', weigherFault: true,
  qualityNote: 'actual = bagged t + silo change', sourceStatus: 'DETECTED', plan: null, piSource: null,
};

describe('declaredPatchFields', () => {
  it('carries the weigher fault and the note of a gateway declaration back unchanged (P3 3.3b)', () => {
    const event = { declaredFigures: GATEWAY_FIGURES };
    const initial = declaredValuesOf(event);
    const patch = declaredPatchFields(
      initial,
      { ...initial, declaredActual: '620', declaredShortfall: '52', physicalType: PRODUCTION_LOSS },
      event,
    );
    expect(patch.declaredFigures).toEqual({ ...GATEWAY_FIGURES, actual: 620, shortfall: 52 });
  });
});

describe('declared figures always carry their unit (5.4, P05)', () => {
  it('a new production loss sends uom t, the unit the form asks for', () => {
    const fields = declaredCreateFields({ ...EMPTY_DECLARED, declaredShortfall: '14.6', physicalType: PRODUCTION_LOSS });
    expect(fields.declaredFigures).toMatchObject({ shortfall: 14.6, uom: 't' });
  });

  it('an edit keeps a stored unit and fills a missing one with the form unit', () => {
    const kg = { declaredFigures: { ...GATEWAY_FIGURES, uom: 'kg' } };
    const initial = declaredValuesOf(kg);
    const keep = declaredPatchFields(initial, { ...initial, declaredShortfall: '50', physicalType: PRODUCTION_LOSS }, kg);
    expect(keep.declaredFigures?.uom).toBe('kg');
    const missing = { declaredFigures: { ...GATEWAY_FIGURES, uom: null } };
    const fill = declaredPatchFields(initial, { ...initial, declaredShortfall: '50', physicalType: PRODUCTION_LOSS }, missing);
    expect(fill.declaredFigures?.uom).toBe('t');
  });
});
