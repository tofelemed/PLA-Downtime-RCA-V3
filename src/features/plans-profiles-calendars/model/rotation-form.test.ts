import { describe, expect, it } from 'vitest';
import { rotationChangeBody, rotationEditValuesOf } from './rotation-form';

const CYCLE = ['Day', 'Day', 'Night', 'Night', null, null, null, null];
const STORED = { pattern: { anchorDate: '2026-11-01', cycle: CYCLE }, effectiveFrom: '2026-11-01', effectiveTo: '2026-11-20', started: false };

describe('rotation change body (7.2b)', () => {
  it('nothing changed sends nothing', () => {
    expect(rotationChangeBody(STORED, rotationEditValuesOf(STORED))).toEqual({});
  });

  it('an emptied end date is null (no end)', () => {
    expect(rotationChangeBody(STORED, { ...rotationEditValuesOf(STORED), effectiveTo: '' })).toEqual({ effectiveTo: null });
  });

  it('before the start, the start and the pattern are sent when changed', () => {
    const values = { ...rotationEditValuesOf(STORED), effectiveFrom: '2026-11-03', cycle: 'Day,-' };
    expect(rotationChangeBody(STORED, values)).toEqual({ effectiveFrom: '2026-11-03', pattern: { anchorDate: '2026-11-01', cycle: ['Day', null] } });
  });

  it('a started rotation (server says so) sends the end date only', () => {
    const started = { ...STORED, started: true };
    const values = { ...rotationEditValuesOf(started), effectiveFrom: '2026-11-03', effectiveTo: '2026-11-06' };
    expect(rotationChangeBody(started, values)).toEqual({ effectiveTo: '2026-11-06' });
  });
});
