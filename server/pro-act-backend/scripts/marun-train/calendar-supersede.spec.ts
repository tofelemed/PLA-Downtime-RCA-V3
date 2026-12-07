import {
  CalendarVersionRow,
  inForceVersion,
  isCorrectedCalendar,
  rotationMatches,
} from './calendar-supersede';
import { SHIFTS } from './train-catalog';

function version(over: Partial<CalendarVersionRow> = {}): CalendarVersionRow {
  return {
    id: 'v',
    unitId: null,
    version: 1,
    state: 'published',
    effectiveFrom: '2026-10-17',
    operationalDayStart: '06:00:00',
    shiftTemplates: SHIFTS.map((s) => ({ ...s })),
    ...over,
  };
}

describe('HDPE-TRAIN calendar supersede (P4 review #2)', () => {
  it('the corrected calendar is 2 × 12 h from 06:00 (seconds ignored)', () => {
    expect(isCorrectedCalendar(version())).toBe(true);
    expect(
      isCorrectedCalendar(
        version({
          shiftTemplates: [
            { name: 'A', startLocal: '06:00', endLocal: '14:00' },
            { name: 'B', startLocal: '14:00', endLocal: '22:00' },
            { name: 'C', startLocal: '22:00', endLocal: '06:00' },
          ],
        }),
      ),
    ).toBe(false);
    expect(isCorrectedCalendar(version({ operationalDayStart: '00:00' }))).toBe(
      false,
    );
  });

  it('the version in force is the highest published one of the scope', () => {
    const rows = [
      version({ id: 'old', version: 1 }),
      version({ id: 'new', version: 3 }),
      version({ id: 'draft', version: 4, state: 'draft' }),
      version({ id: 'unit', version: 5, unitId: 'u1' }),
    ];
    expect(inForceVersion(rows, null)?.id).toBe('new');
    expect(inForceVersion(rows, 'u1')?.id).toBe('unit');
    expect(inForceVersion(rows, 'u2')).toBeUndefined();
  });

  it('a rotation is kept only with the same anchor and cycle', () => {
    const spec = { cycle: ['Day', null], anchorDate: '2026-11-01' };
    const pattern = { anchorDate: '2026-11-01', cycle: ['Day', null] };
    expect(rotationMatches({ pattern }, spec)).toBe(true);
    expect(
      rotationMatches({ pattern: { ...pattern, cycle: ['A', null] } }, spec),
    ).toBe(false);
    expect(
      rotationMatches(
        { pattern: { ...pattern, anchorDate: '2026-10-17' } },
        spec,
      ),
    ).toBe(false);
  });
});
