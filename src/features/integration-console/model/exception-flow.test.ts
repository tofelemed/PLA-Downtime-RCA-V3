import { describe, expect, it } from 'vitest';
import { INGESTION_ERROR_LABELS } from '@/features/ux-kit/labels';
import { ERROR_CODE_INFO } from './exception-flow';

describe('rejected message suggestions (page 56 rulings 13 and 14)', () => {
  const entries = Object.entries(ERROR_CODE_INFO);

  it('name fields by their labels and never tell the reader to publish', () => {
    for (const [code, info] of entries) {
      expect(info.suggestion, code).not.toMatch(/max[A-Z]/);
      expect(info.suggestion, code).not.toMatch(/_timestamp|too_large/);
      expect(info.suggestion, code).not.toMatch(/re-publish|publish source data|fix the publisher/i);
      expect(`${info.label} ${info.suggestion}`, code).not.toMatch(/payload/i);
    }
  });

  it('send republishing and gateway fixes to the data engineering team', () => {
    for (const code of ['not_json', 'stale_timestamp', 'unsupported_version', 'identity_mismatch'] as const) {
      expect(ERROR_CODE_INFO[code].suggestion, code).toMatch(/the data engineering team/i);
    }
  });

  it('use the list words for the message problems', () => {
    expect(ERROR_CODE_INFO.not_json.label).toBe('Message is not a JSON object');
    expect(ERROR_CODE_INFO.too_large.label).toBe('Message too large');
    expect(ERROR_CODE_INFO.too_large.suggestion).toContain('Max message size');
    expect(ERROR_CODE_INFO.stale_timestamp.suggestion).toContain('Max age');
    expect(ERROR_CODE_INFO.future_timestamp.suggestion).toContain('Max future skew');
  });

  it('explain the gateway code mapping items (P3 3.4)', () => {
    for (const code of ['unknown_equipment', 'unknown_product', 'reason_split_invalid', 'uom_mismatch'] as const) {
      expect(INGESTION_ERROR_LABELS[code], code).toBeTruthy();
      expect(ERROR_CODE_INFO[code].label, code).toBeTruthy();
    }
    expect(ERROR_CODE_INFO.unknown_equipment.suggestion).toMatch(/kept on its unit/i);
    expect(ERROR_CODE_INFO.unknown_equipment.suggestion).toMatch(/add the equipment to the plant/i);
    expect(ERROR_CODE_INFO.unknown_product.suggestion).toMatch(/add the product to the plant/i);
    expect(ERROR_CODE_INFO.reason_split_invalid.suggestion).toMatch(/the data engineering team/i);
    expect(ERROR_CODE_INFO.uom_mismatch.suggestion).toMatch(/production profile/i);
    expect(ERROR_CODE_INFO.unknown_unit.suggestion).toMatch(/add the unit to the plant/i);
  });

  it('name no code alias and no "irrecoverable" any more (12 Dec 2026: aliases removed, Dismiss)', () => {
    for (const info of Object.values(ERROR_CODE_INFO)) {
      expect(info.suggestion).not.toMatch(/alias|irrecoverable/i);
    }
  });
});
