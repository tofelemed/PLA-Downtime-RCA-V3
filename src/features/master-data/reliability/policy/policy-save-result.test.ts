import { describe, expect, it } from 'vitest';
import { policySaveResult } from './policy-save-result';

const dateTime = (iso: string) => `at:${iso}`;
const saved = { version: 7, effectiveFrom: '2026-10-22T08:00:00.000Z' };

describe('policySaveResult (save feedback of a new stop / plan policy version, sent for approval: C02)', () => {
  it('plant-wide: "Sent for approval", the version and where it applies once approved, back to the page, Next: the setup step after Stop and plan policy', () => {
    const result = policySaveResult({ what: 'Stop detection', saved, unitId: '', dateTime });
    expect(result.title).toBe('Sent for approval — a second person approves it before it applies');
    expect(result.message).toBe('Stop detection version 7 applies plant-wide once a second person approves it. Periods already calculated keep the version they used.');
    expect(result.listPath).toBe('/master-data/stop-policy');
    expect(result.listLabel).toBe('Stop and plan policy');
    expect(result.next).toEqual({ label: 'Unit impact rules', path: '/master-data/unit-impact-rules' });
  });

  it('a unit override keeps the unit on Back and Next', () => {
    const result = policySaveResult({ what: 'Micro-stop settings', saved, unitId: 'u 1', dateTime });
    expect(result.message).toMatch(/^Micro-stop settings version 7 applies to the chosen unit once /);
    expect(result.listPath).toBe('/master-data/stop-policy?unitId=u%201');
    expect(result.next?.path).toBe('/master-data/unit-impact-rules?unitId=u%201');
  });

  it('a commissioning backdate says from when the version applies once approved', () => {
    const backdated = { ...saved, requestedEffectiveFrom: '2026-10-01T02:30:00.000Z' };
    const result = policySaveResult({ what: 'Stop detection', saved: backdated, unitId: '', dateTime });
    expect(result.message).toBe('Stop detection version 7 applies plant-wide from at:2026-10-01T02:30:00.000Z once a second person approves it. Periods already calculated keep the version they used.');
  });
});
