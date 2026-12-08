import { LossEvent } from './accounting.types';
import { componentIgnored, stopTreatment } from './stop-treatment';

function downtime(over: Partial<LossEvent> = {}): LossEvent {
  return {
    eventId: 'e',
    revisionId: null,
    revision: null,
    occurrenceId: 'e',
    physicalType: 'downtime',
    start: new Date('2026-11-03T04:30:00Z'),
    end: new Date('2026-11-03T06:30:00Z'),
    scheduleClass: 'unplanned',
    oeeComponent: 'availability',
    impactMode: 'full_stop',
    impactFraction: null,
    quantity: null,
    reasonCodeId: null,
    impactCodeId: null,
    failureMode: null,
    ...over,
  };
}

describe('stopTreatment (5.6, D03)', () => {
  it('impact none is no loss; idle is idle; performance or short is micro; the rest a stop', () => {
    expect(stopTreatment(downtime({ impactMode: 'none' }), false)).toBe(
      'no_loss',
    );
    expect(stopTreatment(downtime({ oeeComponent: 'idle' }), true)).toBe(
      'idle',
    );
    expect(
      stopTreatment(downtime({ oeeComponent: 'performance' }), false),
    ).toBe('micro');
    expect(stopTreatment(downtime(), true)).toBe('micro');
    expect(stopTreatment(downtime({ oeeComponent: 'quality' }), false)).toBe(
      'stop',
    );
    expect(stopTreatment(downtime({ oeeComponent: 'none' }), false)).toBe(
      'stop',
    );
  });

  it('a fractional event is not a full stop', () => {
    const derate = downtime({
      impactMode: 'fractional',
      impactFraction: '0.5',
    });
    expect(stopTreatment(derate, false)).toBe('no_loss');
  });
});

describe('componentIgnored (5.6, O4)', () => {
  it('quality is ignored; none only when coded explicitly', () => {
    expect(componentIgnored(downtime({ oeeComponent: 'quality' }))).toBe(true);
    expect(componentIgnored(downtime({ oeeComponent: 'none' }))).toBe(false);
    expect(
      componentIgnored(downtime({ oeeComponent: 'none', reasonCodeId: 'r' })),
    ).toBe(true);
    expect(
      componentIgnored(
        downtime({ oeeComponent: 'none', componentCoded: true }),
      ),
    ).toBe(true);
    expect(
      componentIgnored(
        downtime({
          oeeComponent: 'none',
          reasonWeights: [{ reasonCodeId: 'r', weight: '1' }],
        }),
      ),
    ).toBe(true);
    expect(componentIgnored(downtime())).toBe(false);
  });
});
