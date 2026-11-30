import { UnprocessableEntityException } from '@nestjs/common';
import { ScheduleExclusion } from '../domain/calendar/calendar.types';
import { PlantClock } from '../domain/time/plant-clock';
import {
  HDPE_06_THEN_07,
  HDPE_06,
  NO_CALENDAR,
} from '../../test/fixtures/time/hdpe-clock';
import { assertValid, withPlantDefaults } from './calendar-versions.service';
import { Site } from './entities/site.entity';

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

  it('refuses a day start that is no shift start (T06) or lies in a DST gap (Task 1.5)', () => {
    const current = content({
      from: '2026-11-05T08:00:00+03:30',
      to: '2026-11-05T10:00:00+03:30',
    });
    expect(
      codeOf(() => assertValid({ ...current, operationalDayStart: '07:00' })),
    ).toBe('DAY_START_OFF_SHIFT_BOUNDARY');
    const newYork = {
      ...current,
      timezone: 'America/New_York',
      operationalDayStart: '02:30',
      shiftTemplates: [
        { name: 'Day', startLocal: '02:30', endLocal: '14:30' },
        { name: 'Night', startLocal: '14:30', endLocal: '02:30' },
      ],
      exclusions: [],
    };
    expect(codeOf(() => assertValid(newYork))).toBe('DAY_START_IN_DST_GAP');
  });

  it('accepts exclusion instants with seconds and an offset', () => {
    const current = content({
      from: '2026-11-05T08:00:00+03:30',
      to: '2026-11-05T10:00:00+03:30',
    });
    expect(codeOf(() => assertValid(current))).toBeNull();
  });
});

describe('withPlantDefaults (Task 1.4, T13: the plant owns the time zone)', () => {
  const clock = new PlantClock(HDPE_06);
  const scope = { site: { id: 'site-hdpe' } as Site, unitId: null };
  const body = {
    shiftTemplates: [{ name: 'Day', startLocal: '06:00', endLocal: '18:00' }],
    effectiveFrom: '2026-12-01',
  };

  it('stores the plant zone whether the zone is left out or repeated', () => {
    expect(withPlantDefaults(body, clock, scope).timezone).toBe('Asia/Tehran');
    expect(
      withPlantDefaults({ ...body, timezone: 'Asia/Tehran' }, clock, scope)
        .timezone,
    ).toBe('Asia/Tehran');
  });

  it('refuses another zone with 422 TIMEZONE_NOT_PLANT_ZONE', () => {
    expect(
      codeOf(() =>
        withPlantDefaults({ ...body, timezone: 'Europe/Berlin' }, clock, scope),
      ),
    ).toBe('TIMEZONE_NOT_PLANT_ZONE');
  });

  it('keeps a given day start and fills a missing one from the plant clock on effectiveFrom (Task 1.5)', () => {
    expect(
      withPlantDefaults({ ...body, operationalDayStart: '07:00' }, clock, scope)
        .operationalDayStart,
    ).toBe('07:00');
    expect(withPlantDefaults(body, clock, scope).operationalDayStart).toBe(
      '06:00',
    );
    const changing = new PlantClock(HDPE_06_THEN_07);
    const early = { ...body, effectiveFrom: '2026-11-30' };
    expect(withPlantDefaults(early, changing, scope).operationalDayStart).toBe(
      '06:00',
    );
    expect(withPlantDefaults(body, changing, scope).operationalDayStart).toBe(
      '07:00',
    );
  });

  it('a plant without a published calendar must name the day start: 422 OPERATIONAL_DAY_START_REQUIRED', () => {
    const none = new PlantClock(NO_CALENDAR);
    expect(codeOf(() => withPlantDefaults(body, none, scope))).toBe(
      'OPERATIONAL_DAY_START_REQUIRED',
    );
    expect(
      withPlantDefaults({ ...body, operationalDayStart: '06:00' }, none, scope)
        .operationalDayStart,
    ).toBe('06:00');
  });
});
