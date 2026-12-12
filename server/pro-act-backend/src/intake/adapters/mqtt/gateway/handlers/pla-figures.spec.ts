import { contractSample } from '../../../../../../test/fixtures/mqtt/gateway';
import { PlaDeclaredMessage } from '../message-types/pla-declared';
import { GATEWAY_MESSAGE_TYPES } from '../message-types/registry';
import { plaDeclaredFigures, plaSourceFacts } from './pla-figures';

function message(
  n: number,
  change: Record<string, unknown> = {},
): PlaDeclaredMessage {
  return GATEWAY_MESSAGE_TYPES.pla_declared.parse({
    ...contractSample(n),
    ...change,
  }) as PlaDeclaredMessage;
}

/** The declared figures and the source facts of a flat PLA message (`docs/MQTT_PAYLOADS_FOR_OT.md` §2). */
describe('plaDeclaredFigures', () => {
  it('sample 1: the shift figures in tonnes, a measured actual and the status', () => {
    expect(plaDeclaredFigures(message(1))).toEqual({
      planned: 336,
      actual: 321.4,
      shortfall: 14.6,
      uom: 't',
      measurementQuality: 'GOOD',
      weigherFault: false,
      qualityNote: null,
      sourceStatus: 'DETECTED',
      plan: null,
      piSource: null,
    });
  });

  it('sample 2: estimated: true is a weigher fault with a substituted actual', () => {
    expect(plaDeclaredFigures(message(2))).toMatchObject({
      planned: 672,
      actual: 618,
      shortfall: 54,
      measurementQuality: 'SUBSTITUTED',
      weigherFault: true,
    });
  });

  it('estimated left out: the measurement quality is not known', () => {
    expect(
      plaDeclaredFigures(message(3, { estimated: undefined })),
    ).toMatchObject({
      sourceStatus: 'CONFIRMED',
      measurementQuality: null,
      weigherFault: null,
    });
  });

  it('a negative shortfall stays signed (overproduction, P3-7)', () => {
    const over = message(1, {
      actual_good_t: 340,
      shortfall_t: -4,
      reasons: undefined,
    });
    expect(plaDeclaredFigures(over)).toMatchObject({
      actual: 340,
      shortfall: -4,
    });
  });
});

describe('plaSourceFacts', () => {
  it('sample 1: date, shift, cadence, product and the split in tonnes', () => {
    expect(plaSourceFacts(message(1))).toEqual({
      productionDate: '2026-11-03',
      shiftName: 'Day',
      cadence: 'shift',
      productCode: 'HD5502',
      reasonSplit: [
        { reasonCode: 'MECH-VIBRATION', quantity: 11.7, uom: 't' },
        { reasonCode: 'SPEED-LOSS', quantity: 2.9, uom: 't' },
      ],
    });
  });

  it('sample 2: a message without shift_name covers the day', () => {
    expect(plaSourceFacts(message(2))).toMatchObject({
      cadence: 'day',
      shiftName: null,
    });
  });

  it('no split and no product are stored as null', () => {
    expect(
      plaSourceFacts(message(3, { reasons: undefined, product_code: null })),
    ).toMatchObject({ reasonSplit: null, productCode: null });
  });
});
