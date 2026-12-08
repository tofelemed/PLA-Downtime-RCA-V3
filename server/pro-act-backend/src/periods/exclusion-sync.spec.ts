import type { InstancePiece } from '../domain/periods/period-builder';
import { exclusionOf, syncKeptExclusions } from './exclusion-sync';

const at = (iso: string) => new Date(iso);
const DAY = {
  utcStart: at('2026-11-02T02:30:00Z'),
  utcEnd: at('2026-11-02T14:30:00Z'),
};
const NIGHT = {
  utcStart: at('2026-11-02T14:30:00Z'),
  utcEnd: at('2026-11-03T02:30:00Z'),
};

function piece(start: string, end: string, kind: string | null): InstancePiece {
  return {
    id: `si-${start}`,
    unitId: 'u1',
    localDate: '2026-11-02',
    shiftName: 'Day',
    utcStart: at(start),
    utcEnd: at(end),
    isExcluded: kind !== null,
    exclusionKind: kind,
    calendarVersionId: 'cv',
  };
}

/** 5.9 (T04): a kept date's periods take their exclusion from the date's current pieces (D-P4-4). */
describe('exclusionOf', () => {
  it('excluded only when every piece of the period is, with the first piece’s kind', () => {
    const pieces = [
      piece('2026-11-02T02:30:00Z', '2026-11-02T08:30:00Z', 'holiday'),
      piece('2026-11-02T08:30:00Z', '2026-11-02T14:30:00Z', 'turnaround'),
      piece('2026-11-02T14:30:00Z', '2026-11-03T02:30:00Z', null),
    ];
    expect(exclusionOf(DAY, pieces)).toEqual({
      isExcluded: true,
      exclusionKind: 'holiday',
    });
    expect(exclusionOf(NIGHT, pieces)).toEqual({
      isExcluded: false,
      exclusionKind: null,
    });
  });

  it('a partial exclusion stays inside the period (T03); no pieces is not excluded', () => {
    const pieces = [
      piece('2026-11-02T02:30:00Z', '2026-11-02T08:30:00Z', 'holiday'),
      piece('2026-11-02T08:30:00Z', '2026-11-02T14:30:00Z', null),
    ];
    expect(exclusionOf(DAY, pieces).isExcluded).toBe(false);
    expect(exclusionOf(DAY, [])).toEqual({
      isExcluded: false,
      exclusionKind: null,
    });
  });
});

describe('syncKeptExclusions', () => {
  it('updates only the periods whose flag differs and returns their ids', async () => {
    const calls: Array<{ sql: string; params: unknown[] }> = [];
    const manager = {
      query: (sql: string, params: unknown[]) => {
        calls.push({ sql, params });
        if (sql.includes('current_production_periods')) {
          return Promise.resolve([
            {
              id: 'p-day',
              utc_start: DAY.utcStart,
              utc_end: DAY.utcEnd,
              is_excluded: true,
              exclusion_kind: 'holiday',
            },
            {
              id: 'p-night',
              utc_start: NIGHT.utcStart,
              utc_end: NIGHT.utcEnd,
              is_excluded: false,
              exclusion_kind: null,
            },
          ]);
        }
        if (sql.includes('shift_instances')) {
          return Promise.resolve([
            {
              id: 's1',
              unit_id: 'u1',
              local_date: '2026-11-02',
              shift_name: 'Day',
              utc_start: DAY.utcStart,
              utc_end: DAY.utcEnd,
              is_excluded: false,
              exclusion_kind: null,
              calendar_version_id: 'cv',
            },
            {
              id: 's2',
              unit_id: 'u1',
              local_date: '2026-11-02',
              shift_name: 'Night',
              utc_start: NIGHT.utcStart,
              utc_end: NIGHT.utcEnd,
              is_excluded: false,
              exclusion_kind: null,
              calendar_version_id: 'cv',
            },
          ]);
        }
        return Promise.resolve([]);
      },
    };
    const changed = await syncKeptExclusions(manager as never, {
      tenantId: 't1',
      unitId: 'u1',
      dates: ['2026-11-02'],
    });
    expect(changed).toEqual(['p-day']);
    const updates = calls.filter((c) => c.sql.startsWith('UPDATE'));
    expect(updates.map((u) => u.params)).toEqual([
      ['p-day', false, null, 't1'],
    ]);
  });

  it('does nothing without dates', async () => {
    const manager = { query: jest.fn() };
    expect(
      await syncKeptExclusions(manager as never, {
        tenantId: 't1',
        unitId: 'u1',
        dates: [],
      }),
    ).toEqual([]);
    expect(manager.query).not.toHaveBeenCalled();
  });
});
