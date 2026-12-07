import { EXT1_CADENCE } from '../../../test/fixtures/cadence/hdpe-cadence';
import {
  CadenceRuleError,
  cadenceOn,
  grainOn,
  rebuildRange,
  requestRows,
} from './unit-cadence';

/** The code of the cadence rule a call breaks, or null. */
function refusal(call: () => unknown): string | null {
  try {
    call();
    return null;
  } catch (error: unknown) {
    return error instanceof CadenceRuleError ? error.code : 'unexpected';
  }
}

describe('unit cadence (P4 4.2a)', () => {
  it('the grain in force follows the latest row on or before the date; no row is shift', () => {
    expect(
      ['2026-10-31', '2026-11-03', '2026-11-04', '2026-11-05'].map((date) =>
        grainOn(EXT1_CADENCE, 'ext1', date),
      ),
    ).toEqual(['shift', 'shift', 'day', 'shift']);
    expect(cadenceOn(EXT1_CADENCE, 'ext1', '2026-11-04')?.id).toBe('g2');
    expect(cadenceOn(EXT1_CADENCE, 'other', '2026-11-04')).toBeNull();
  });

  it('one day per day adds the return row; an approved row on the until date makes it unnecessary', () => {
    const shiftOnly = EXT1_CADENCE.slice(0, 1);
    expect(
      requestRows(
        {
          unitId: 'ext1',
          fromDate: '2026-11-11',
          grain: 'day',
          untilDate: '2026-11-12',
        },
        shiftOnly,
      ),
    ).toEqual([
      { fromDate: '2026-11-11', grain: 'day' },
      { fromDate: '2026-11-12', grain: 'shift' },
    ]);
    expect(
      requestRows(
        {
          unitId: 'ext1',
          fromDate: '2026-11-04',
          grain: 'day',
          untilDate: '2026-11-05',
        },
        [EXT1_CADENCE[0], EXT1_CADENCE[2]],
      ),
    ).toEqual([{ fromDate: '2026-11-04', grain: 'day' }]);
  });

  it('a unit without a row gets its first shift row (the row makes it a declared unit), 4.11b', () => {
    expect(
      requestRows(
        {
          unitId: 'ext1',
          fromDate: '2026-10-17',
          grain: 'shift',
          untilDate: null,
        },
        [],
      ),
    ).toEqual([{ fromDate: '2026-10-17', grain: 'shift' }]);
  });

  it('refuses the same grain, an until date not after the start, and a row inside the requested days', () => {
    expect(
      refusal(() =>
        requestRows(
          {
            unitId: 'ext1',
            fromDate: '2026-11-04',
            grain: 'day',
            untilDate: null,
          },
          EXT1_CADENCE,
        ),
      ),
    ).toBe('CADENCE_SAME_GRAIN');
    expect(
      refusal(() =>
        requestRows(
          {
            unitId: 'ext1',
            fromDate: '2026-11-04',
            grain: 'shift',
            untilDate: '2026-11-04',
          },
          EXT1_CADENCE,
        ),
      ),
    ).toBe('CADENCE_UNTIL_BEFORE_FROM');
    expect(
      refusal(() =>
        requestRows(
          {
            unitId: 'ext1',
            fromDate: '2026-11-03',
            grain: 'day',
            untilDate: '2026-11-06',
          },
          EXT1_CADENCE,
        ),
      ),
    ).toBe('CADENCE_OVERLAP');
  });

  it('the rebuild range ends at the until date, else at the next approved row, else it is open-ended', () => {
    expect(
      rebuildRange(
        { unitId: 'ext1', fromDate: '2026-11-11', untilDate: '2026-11-12' },
        EXT1_CADENCE,
      ),
    ).toEqual({ fromDate: '2026-11-11', toDate: '2026-11-12' });
    expect(
      rebuildRange(
        { unitId: 'ext1', fromDate: '2026-11-02', untilDate: null },
        EXT1_CADENCE,
      ),
    ).toEqual({ fromDate: '2026-11-02', toDate: '2026-11-04' });
    expect(
      rebuildRange(
        { unitId: 'ext1', fromDate: '2026-11-20', untilDate: null },
        EXT1_CADENCE,
      ),
    ).toEqual({ fromDate: '2026-11-20', toDate: null });
  });
});
