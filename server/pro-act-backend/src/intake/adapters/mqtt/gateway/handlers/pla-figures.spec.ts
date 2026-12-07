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

/** 06 §3.1 / §5: the declared figures and the source facts of a `pla_declared` message. */
describe('plaDeclaredFigures', () => {
  it('sample 1: the shift figures, the PI flag, the status and the totaliser tag', () => {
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
      piSource: {
        actualTag: 'MRN.HDPE.EXT1.FQ1001.TOT',
        eventFrameId: '3b9f6c2e-8d41-4f0a-9c7e-5a2d1e60b4f3',
      },
    });
  });

  it('sample 2: a substituted actual keeps the weigher fault and the note', () => {
    expect(plaDeclaredFigures(message(2))).toMatchObject({
      planned: 672,
      actual: 618,
      shortfall: 54,
      measurementQuality: 'SUBSTITUTED',
      weigherFault: true,
      qualityNote: expect.stringContaining(
        'WIT-1001 pellet belt weigher',
      ) as string,
    });
  });

  it('sample 3 has no PI source and no quality flag beyond GOOD; a missing quality block is null', () => {
    expect(plaDeclaredFigures(message(3))).toMatchObject({
      shortfall: 12.8,
      sourceStatus: 'CONFIRMED',
      piSource: null,
    });
    expect(
      plaDeclaredFigures(message(3, { measurement_quality: undefined })),
    ).toMatchObject({
      measurementQuality: null,
      weigherFault: null,
      qualityNote: null,
    });
  });

  it('a negative shortfall stays signed (overproduction, P3-7)', () => {
    const over = message(1, {
      actual_good: { value: 340, uom: 't' },
      shortfall: { value: -4, uom: 't' },
      reasons: undefined,
    });
    expect(plaDeclaredFigures(over)).toMatchObject({
      actual: 340,
      shortfall: -4,
    });
  });
});

describe('plaSourceFacts', () => {
  it('sample 1: date, shift, cadence, product, the quantity split and the PI provenance', () => {
    expect(plaSourceFacts(message(1))).toEqual({
      productionDate: '2026-11-03',
      shiftName: 'Day',
      cadence: 'shift',
      productCode: 'HD5502',
      reasonSplit: [
        { reasonCode: 'MECH-VIBRATION', quantity: 11.7, uom: 't' },
        { reasonCode: 'SPEED-LOSS', quantity: 2.9, uom: 't' },
      ],
      piSource: {
        dataArchive: 'PIDA-MARUN',
        afServer: 'PIAF-MARUN',
        afDatabase: 'HDPE',
        elementPath: '\\\\PIAF-MARUN\\HDPE\\Marun\\Polymer\\Line1\\Extruder1',
        eventFrameTemplate: 'PLA Shift Declaration',
        eventFrameId: '3b9f6c2e-8d41-4f0a-9c7e-5a2d1e60b4f3',
        points: 'MRN.HDPE.EXT1.FQ1001.TOT; MRN.HDPE.EXT1.PLAN.SHIFT',
      },
    });
  });

  it('sample 2: a day message has no shift; a share split keeps its shares', () => {
    expect(plaSourceFacts(message(2))).toMatchObject({
      cadence: 'day',
      shiftName: null,
      reasonSplit: [
        { reasonCode: 'FEED-STARVED', share: 0.5 },
        { reasonCode: 'PROC-SCREEN', share: 0.35 },
      ],
    });
  });

  it('no split and no PI source are stored as null', () => {
    expect(plaSourceFacts(message(3, { reasons: undefined }))).toMatchObject({
      reasonSplit: null,
      piSource: null,
    });
  });
});
