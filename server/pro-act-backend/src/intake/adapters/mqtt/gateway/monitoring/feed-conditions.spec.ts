import {
  DAY_4NOV,
  NIGHT_SHIFT_3NOV,
} from '../../../../../../test/fixtures/cadence/hdpe-cadence';
import {
  FeedCondition,
  feedConditions,
  FeedMonitorInput,
  FeedPlaEvent,
  FeedSlot,
} from './feed-conditions';

type Gateway = FeedMonitorInput['gateways'][number];

/** Extruder1 on 3 Nov 2026 (Asia/Tehran): Day 02:30Z–14:30Z, Night 14:30Z–02:30Z; PLA due 30 min, confirm 120 min. */
function input(change: Partial<FeedMonitorInput> = {}): FeedMonitorInput {
  return {
    connectionId: 'c1',
    monitoring: {
      plaUnits: ['Extruder1'],
      plaDueMinutes: 30,
      confirmDueMinutes: 120,
    },
    gateways: [],
    slots: [
      slot('2026-11-03', 'Day', {
        start: '2026-11-03T02:30:00Z',
        end: '2026-11-03T14:30:00Z',
      }),
      slot('2026-11-03', 'Night', NIGHT_SHIFT_3NOV),
    ],
    plaEvents: [],
    ...change,
  };
}

function slot(
  localDate: string,
  shiftName: string | null,
  window: { start: string; end: string },
): FeedSlot {
  return {
    unitCode: 'Extruder1',
    localDate,
    shiftName,
    utcStart: new Date(window.start),
    utcEnd: new Date(window.end),
  };
}

/** A PLA of Extruder1, dated 3 Nov with no shift (a day message) unless the change says otherwise. */
function pla(change: {
  start: string;
  end: string;
  sourceStatus: string;
  retracted?: boolean;
  productionDate?: string;
  shiftName?: string | null;
}): FeedPlaEvent {
  return {
    id: 'e1',
    unitCode: 'Extruder1',
    start: new Date(change.start),
    end: new Date(change.end),
    sourceStatus: change.sourceStatus,
    retracted: change.retracted ?? false,
    productionDate: change.productionDate ?? '2026-11-03',
    shiftName: change.shiftName ?? null,
  };
}

function online(receivedAt: string, intervalS: number): Gateway {
  return {
    gatewayId: 'gw01',
    state: 'ONLINE',
    receivedAt: new Date(receivedAt),
    heartbeatIntervalS: intervalS,
    offlineSince: null,
  };
}

const dayShift = (c: FeedCondition) => c.shiftName === 'Day';

describe('feedConditions (P3 3.7, I15)', () => {
  it('no PLA for the Day shift of 3 Nov fires at 15:00Z, not at 14:59:59Z', () => {
    expect(
      feedConditions(
        input({ plaEvents: [] }),
        new Date('2026-11-03T14:59:59Z'),
      ).filter(dayShift),
    ).toEqual([]);
    expect(
      feedConditions(
        input({ plaEvents: [] }),
        new Date('2026-11-03T15:00:00Z'),
      ).filter(dayShift),
    ).toEqual([
      expect.objectContaining({
        kind: 'pla_missing',
        dedupeKey: 'feed:pla_missing:c1:Extruder1:2026-11-03:Day',
        dueAt: new Date('2026-11-03T15:00:00Z'),
      }),
    ]);
  });

  it('a day message for 3 Nov covers both shifts; an unconfirmed PLA alerts at end + 120 min', () => {
    const day = pla({
      start: '2026-11-03T02:30:00Z',
      end: '2026-11-04T02:30:00Z',
      sourceStatus: 'DETECTED',
    });
    const conditions = feedConditions(
      input({ plaEvents: [day] }),
      new Date('2026-11-04T04:30:00Z'),
    );
    expect(conditions.map((c) => c.kind)).toEqual(['pla_unconfirmed']);
    expect(conditions[0]).toMatchObject({
      dedupeKey: 'feed:pla_unconfirmed:c1:e1',
      eventId: 'e1',
      dueAt: new Date('2026-11-04T04:30:00Z'),
    });
    expect(
      feedConditions(
        input({ plaEvents: [day] }),
        new Date('2026-11-04T04:29:59Z'),
      ),
    ).toEqual([]);
  });

  it('a confirmed PLA raises nothing; a retracted one covers nothing', () => {
    const shift = {
      start: '2026-11-03T02:30:00Z',
      end: '2026-11-03T14:30:00Z',
    };
    const at = new Date('2026-11-03T17:00:00Z');
    const confirmed = pla({
      ...shift,
      sourceStatus: 'CONFIRMED',
      shiftName: 'Day',
    });
    expect(
      feedConditions(input({ plaEvents: [confirmed] }), at).filter(dayShift),
    ).toEqual([]);
    const retracted = pla({
      ...shift,
      sourceStatus: 'DETECTED',
      retracted: true,
      shiftName: 'Day',
    });
    expect(
      feedConditions(input({ plaEvents: [retracted] }), at).map((c) => c.kind),
    ).toEqual(['pla_missing']);
  });

  it('a day slot of 4 Nov alerts at 03:00Z on 5 Nov, once, keyed __day, with no shift name (4.6b)', () => {
    const days = input({ slots: [slot('2026-11-04', null, DAY_4NOV)] });
    expect(feedConditions(days, new Date('2026-11-05T02:59:59Z'))).toEqual([]);
    const conditions = feedConditions(days, new Date('2026-11-05T03:00:00Z'));
    expect(conditions).toHaveLength(1);
    expect(conditions[0]).toMatchObject({
      kind: 'pla_missing',
      dedupeKey: 'feed:pla_missing:c1:Extruder1:2026-11-04:__day',
      productionDate: '2026-11-04',
      shiftName: null,
      dueAt: new Date('2026-11-05T03:00:00Z'),
    });
  });

  it('a Night PLA dated 3 Nov covers the Night slot of 3 Nov, not of 4 Nov (4.6b, I10)', () => {
    const plaNight = pla({
      ...NIGHT_SHIFT_3NOV,
      sourceStatus: 'CONFIRMED',
      shiftName: 'Night',
    });
    const conditions = feedConditions(
      input({
        slots: [
          slot('2026-11-03', 'Night', NIGHT_SHIFT_3NOV),
          slot('2026-11-04', 'Night', {
            start: '2026-11-04T14:30:00Z',
            end: '2026-11-05T02:30:00Z',
          }),
        ],
        plaEvents: [plaNight],
      }),
      new Date('2026-11-05T03:00:00Z'),
    );
    expect(conditions.map((c) => c.dedupeKey)).toEqual([
      'feed:pla_missing:c1:Extruder1:2026-11-04:Night',
    ]);
  });

  it('a PLA covers by date and shift, not by window: a Day PLA does not cover the Night slot; a day slot takes any PLA of its date', () => {
    const at = new Date('2026-11-04T03:00:00Z');
    const dayPla = pla({
      start: '2026-11-03T02:30:00Z',
      end: '2026-11-04T02:30:00Z',
      sourceStatus: 'CONFIRMED',
      shiftName: 'Day',
    });
    expect(
      feedConditions(input({ plaEvents: [dayPla] }), at).map(
        (c) => c.shiftName,
      ),
    ).toEqual(['Night']);
    const daySlot = slot('2026-11-03', null, {
      start: '2026-11-03T02:30:00Z',
      end: '2026-11-04T02:30:00Z',
    });
    expect(
      feedConditions(input({ slots: [daySlot], plaEvents: [dayPla] }), at),
    ).toEqual([]);
  });

  it('a shift of a unit that declares no PLA is never missing', () => {
    const conditions = feedConditions(
      input({
        monitoring: { plaUnits: [], plaDueMinutes: 30, confirmDueMinutes: 120 },
      }),
      new Date('2026-11-05T00:00:00Z'),
    );
    expect(conditions).toEqual([]);
  });

  it('heartbeat 12:06:00Z every 60 s: offline after 12:09:00Z', () => {
    expect(
      feedConditions(
        input({ gateways: [online('2026-11-03T12:06:00Z', 60)] }),
        new Date('2026-11-03T12:09:00Z'),
      ),
    ).toEqual([]);
    expect(
      feedConditions(
        input({ gateways: [online('2026-11-03T12:06:00Z', 60)] }),
        new Date('2026-11-03T12:09:01Z'),
      )[0].kind,
    ).toBe('gateway_offline');
  });

  it('a heartbeat timeout followed by the Last Will is one alert (the key names the last ONLINE receive time)', () => {
    const timedOut = feedConditions(
      input({ gateways: [online('2026-11-03T12:06:00Z', 60)] }),
      new Date('2026-11-03T12:09:30Z'),
    );
    const will: Gateway = {
      ...online('2026-11-03T12:06:00Z', 60),
      state: 'OFFLINE',
      offlineSince: new Date('2026-11-03T12:10:00Z'),
    };
    const afterWill = feedConditions(
      input({ gateways: [will] }),
      new Date('2026-11-03T12:11:00Z'),
    );
    expect(afterWill).toEqual(timedOut);
    expect(afterWill[0]).toMatchObject({
      dedupeKey: 'feed:gateway_offline:c1:gw01:2026-11-03T12:06:00.000Z',
      gatewayId: 'gw01',
      dueAt: new Date('2026-11-03T12:09:00Z'),
    });
  });

  it('a Last Will before the timeout is offline at once, due at the Will', () => {
    const will: Gateway = {
      ...online('2026-11-03T12:06:00Z', 60),
      state: 'OFFLINE',
      offlineSince: new Date('2026-11-03T12:07:00Z'),
    };
    expect(
      feedConditions(
        input({ gateways: [will] }),
        new Date('2026-11-03T12:07:30Z'),
      ),
    ).toEqual([
      expect.objectContaining({
        kind: 'gateway_offline',
        dueAt: new Date('2026-11-03T12:07:00Z'),
      }),
    ]);
  });
});
