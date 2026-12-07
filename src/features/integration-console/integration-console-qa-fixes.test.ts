import { describe, expect, it } from 'vitest';
import { sampleDisplayValue, type SignalSample } from './historian/historian-model';
import { ERROR_CODE_INFO } from './model/exception-flow';
import { signalUomText } from './model/signal-uom';

describe('integration console QA fixes (2026-10-19)', () => {
  it('M5: a counter shows its unit alone; only a rate carries the time base', () => {
    expect(signalUomText({ canonicalUom: 't', rateTimebase: 'h', semanticType: 'counter' })).toBe('t');
    expect(signalUomText({ canonicalUom: 't/h', rateTimebase: 'h', semanticType: 'rate' })).toMatch(/^t\/h per hour$/);
    expect(signalUomText({ canonicalUom: null, rateTimebase: null, semanticType: 'state' })).toBe('Not set');
  });

  it('M7: the version refusal reads as words, not a raw key', () => {
    expect(ERROR_CODE_INFO.unsupported_version.label).toBe('Unsupported message version');
  });

  it('L25: historian values have a fixed precision with separators; states keep their name', () => {
    const sample = (value: string | null, stateName: string | null = null) => ({ value, stateName }) as SignalSample;
    expect(sampleDisplayValue(sample('986.467'))).toBe('986.47');
    expect(sampleDisplayValue(sample('12345.5'))).toBe('12,345.50');
    expect(sampleDisplayValue(sample(null, 'RUN'))).toBe('RUN');
  });
});
