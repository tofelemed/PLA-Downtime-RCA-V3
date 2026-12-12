import { describe, expect, it } from 'vitest';
import type { PlanVersionView } from '@/api/v2/types/plans';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { planBasisText, planCrossesYear, planWindowText } from './plan-facts';

const decimal = (value: string | null | undefined) => formatDecimal(value, 2);
const version = (patch: Partial<PlanVersionView>) => ({ basis: 'quantity', headerTarget: '224', ...patch }) as PlanVersionView;

/** Page 9 ruling 20: the plan's window and basis said once, in the period card's help, on the plant clock and calendar. */
describe('plan facts', () => {
  it('writes the plan window with the year at both ends, on the plant clock', () => {
    expect(planWindowText('2026-10-17T02:30:00.000Z', '2026-10-18T02:30:00.000Z', 'Asia/Tehran', { calendar: 'gregorian', digits: 'latin' })).toBe('17 Oct 2026 06:00 – 18 Oct 2026 06:00');
    expect(planWindowText('2025-12-20T02:30:00.000Z', '2026-01-10T02:30:00.000Z', 'Asia/Tehran', { calendar: 'gregorian', digits: 'latin' })).toBe('20 Dec 2025 06:00 – 10 Jan 2026 06:00');
  });

  it('follows the plant calendar and digits', () => {
    expect(planWindowText('2026-10-17T02:30:00.000Z', '2026-10-18T02:30:00.000Z', 'Asia/Tehran', { calendar: 'persian', digits: 'persian' })).toBe('۲۵ Mehr ۱۴۰۵ ۰۶:۰۰ – ۲۶ Mehr ۱۴۰۵ ۰۶:۰۰');
  });

  it('states the basis and the header target with its unit note in the plan form wording (UI review 9.12)', () => {
    expect(planBasisText(version({}), decimal)).toBe(`Quantity-based · header target ${decimal('224')} (profile unit)`);
    expect(planBasisText(version({ basis: 'time', headerTarget: null }), decimal)).toBe('Time-based · header target — (profile unit)');
    expect(planBasisText(version({ basis: 'manual' }), decimal)).toMatch(/^Manual targets · /);
  });

  it('adds the year to period dates only when the plan window crosses a year', () => {
    expect(planCrossesYear({ min: '2026-10-17', max: '2026-10-17' }, 'gregorian')).toBe(false);
    expect(planCrossesYear({ min: '2025-12-20', max: '2026-01-09' }, 'gregorian')).toBe(true);
    // the Persian year turns at Nowruz, not on 1 January
    expect(planCrossesYear({ min: '2025-12-20', max: '2026-01-09' }, 'persian')).toBe(false);
    expect(planCrossesYear({ min: '2026-03-15', max: '2026-03-25' }, 'persian')).toBe(true);
    expect(planCrossesYear({ min: '', max: '' }, 'gregorian')).toBe(false);
  });
});
