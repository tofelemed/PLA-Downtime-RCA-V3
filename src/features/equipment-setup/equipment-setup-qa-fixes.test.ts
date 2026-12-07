import { describe, expect, it } from 'vitest';
import { capabilitiesOf } from '@/features/auth/capabilities';
import { lastPlantDay, readinessQuery } from './readiness-model';
import { rangeFromDates } from '@/features/ux-kit/date-inputs';
import { canOpenStep, setupStep } from './setup-steps';

describe('equipment setup QA fixes (2026-10-19)', () => {
  it('L15: a master-data admin opens the master-data steps read-only; other pages keep their capability', () => {
    const bahram = capabilitiesOf(['master_data_admin']);
    expect(bahram.canWriteOeePolicy).toBe(false);
    expect(canOpenStep(setupStep('stop-policy'), bahram)).toBe(true);
    expect(canOpenStep(setupStep('state'), bahram)).toBe(true);
    expect(canOpenStep(setupStep('connection'), bahram)).toBe(false);
    const operator = capabilitiesOf(['operator']);
    expect(canOpenStep(setupStep('stop-policy'), operator)).toBe(false);
  });

  it('L14: the default readiness window is the last whole plant day before the server production day, end exclusive internally', () => {
    expect(lastPlantDay('Asia/Tehran', '2026-10-19')).toEqual({ from: '2026-10-17T20:30:00.000Z', to: '2026-10-18T20:30:00.000Z' });
  });

  it('re-test N2 / 1.8b: a date-only readiness window is sent as the server window of those production days', () => {
    const picked = rangeFromDates({ start: '2026-10-17', end: '2026-10-17' }, 'Asia/Tehran');
    const server = { from: '2026-10-17T02:30:00.000Z', to: '2026-10-18T02:30:00.000Z' };
    expect(readinessQuery('u1', { productId: '', operatingMode: 'normal', range: picked }, server)).toMatchObject(server);
    // while the server window loads, nothing is sent
    expect(readinessQuery('u1', { productId: '', operatingMode: 'normal', range: picked }, null)).toBeNull();
  });

  it('re-test N2 / 1.8b: the default day follows the server production day (before 06:00 the day before still runs)', () => {
    // 04:30 Tehran on 19 Oct: the server says production day 18 Oct, so the last whole day is 17 Oct
    expect(lastPlantDay('Asia/Tehran', '2026-10-18')).toEqual(rangeFromDates({ start: '2026-10-17', end: '2026-10-17' }, 'Asia/Tehran'));
    expect(lastPlantDay('Asia/Tehran', '2026-10-19')).toEqual(rangeFromDates({ start: '2026-10-18', end: '2026-10-18' }, 'Asia/Tehran'));
  });
});
