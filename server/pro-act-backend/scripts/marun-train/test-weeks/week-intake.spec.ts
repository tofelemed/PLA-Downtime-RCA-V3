import { plaEventId, stopEventId } from './messages';
import { shiftsOf, STOPS, TEST_DAYS, WORKFLOW } from './schedule';
import { WeekEvent } from './week-context';
import { missingIntake } from './week-intake';

function event(eventId: string, sourceStatus: string | null): WeekEvent {
  return {
    id: eventId,
    eventId,
    unitId: 'u',
    assetId: null,
    startTime: '2026-11-01T02:30:00Z',
    endTime: '2026-11-01T03:00:00Z',
    productionDate: null,
    shiftName: null,
    reasonCodeId: null,
    quantity: null,
    rowVersion: 1,
    classification: { physicalType: 'production_loss' },
    verification: { verifiedAt: null },
    declaredFigures: sourceStatus === null ? null : { sourceStatus },
  };
}

const confirmedThrough = (date: string) => date <= WORKFLOW.confirmedThrough;

function allEvents(status: (date: string) => string): WeekEvent[] {
  const stops = STOPS.filter((s) => s.via === 'gateway').map((s) =>
    event(stopEventId(s), null),
  );
  const pla = TEST_DAYS.flatMap((date) =>
    shiftsOf(date).map((shift) => event(plaEventId(date, shift), status(date))),
  );
  return [...stops, ...pla];
}

describe('test-weeks intake wait (P4 review #1)', () => {
  it('is settled when every PLA through 13 Nov is CONFIRMED and 14 Nov is DETECTED', () => {
    const events = allEvents((d) =>
      confirmedThrough(d) ? 'CONFIRMED' : 'DETECTED',
    );
    expect(missingIntake(events)).toEqual([]);
  });

  it('still waits while a revision-1 DETECTED PLA up to 13 Nov has no revision 2 yet', () => {
    const events = allEvents((d) =>
      d === '2026-11-13' || !confirmedThrough(d) ? 'DETECTED' : 'CONFIRMED',
    );
    const left = missingIntake(events);
    expect(left.length).toBeGreaterThan(0);
    expect(left.every((id) => id.includes('-PLA-20261113-'))).toBe(true);
  });

  it('waits for a missing PLA and an open stop', () => {
    const events = allEvents(() => 'CONFIRMED').slice(1);
    events[0] = { ...events[0], endTime: null };
    expect(missingIntake(events).length).toBeGreaterThanOrEqual(1);
  });
});
