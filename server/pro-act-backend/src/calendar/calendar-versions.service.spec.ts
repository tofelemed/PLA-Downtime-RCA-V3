import { UnprocessableEntityException } from '@nestjs/common';
import { ScheduleExclusion } from '../domain/calendar/calendar.types';
import { assertValid } from './calendar-versions.service';

/** F8: Marun runs 2 × 12 h from 06:00 Tehran; one exclusion per case. */
function content(exclusion: Pick<ScheduleExclusion, 'from' | 'to'>) {
  return {
    timezone: 'Asia/Tehran',
    operationalDayStart: '06:00',
    shiftTemplates: [
      { name: 'Day', startLocal: '06:00', endLocal: '18:00' },
      { name: 'Night', startLocal: '18:00', endLocal: '06:00' },
    ],
    exclusions: [
      {
        ...exclusion,
        reason: 'Extruder screen change',
        kind: 'planned_shutdown' as const,
      },
    ],
    effectiveFrom: '2026-11-01',
    effectiveTo: null,
  };
}

function codeOf(work: () => void): unknown {
  try {
    work();
  } catch (error: unknown) {
    if (error instanceof UnprocessableEntityException) {
      return (error.getResponse() as { code?: unknown }).code;
    }
    throw error;
  }
  return null;
}

describe('assertValid (create, update and publish of a calendar version)', () => {
  it('refuses a seconds-less exclusion instant with 422 INVALID_EXCLUSION (A04 write boundary)', () => {
    const legacy = content({
      from: '2026-11-05T08:00+03:30',
      to: '2026-11-05T10:00+03:30',
    });
    expect(codeOf(() => assertValid(legacy))).toBe('INVALID_EXCLUSION');
  });

  it('accepts exclusion instants with seconds and an offset', () => {
    const current = content({
      from: '2026-11-05T08:00:00+03:30',
      to: '2026-11-05T10:00:00+03:30',
    });
    expect(codeOf(() => assertValid(current))).toBeNull();
  });
});
