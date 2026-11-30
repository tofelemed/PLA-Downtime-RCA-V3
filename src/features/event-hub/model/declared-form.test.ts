import { describe, expect, it } from 'vitest';
import type { DeclaredFigures } from '@/api/v2/types/events';
import { declaredPatchFields, declaredValuesOf } from './declared-form';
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
