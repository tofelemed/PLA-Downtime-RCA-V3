import { ProductionEvent } from '../../production-event/production-event.entity';
import { toProductionEventV2View } from './production-event-v2.view';

const AS_OF = new Date('2026-11-06T00:00:00Z');

function eventOf(day: Partial<ProductionEvent>): ProductionEvent {
  return {
    id: 'e-1',
    unitId: 'u-1',
    startTime: new Date('2026-11-03T14:30:00Z'),
    endTime: new Date('2026-11-04T02:30:00Z'),
    physicalType: 'production_loss',
    physicalState: 'closed',
    rowVersion: 1,
    ...day,
  } as ProductionEvent;
}

/** Task 4.1 (I10): the event read carries the production date and shift the day trigger stored. */
describe('toProductionEventV2View production day', () => {
  it('passes the stored production date and shift through', () => {
    const view = toProductionEventV2View(
      eventOf({ productionDate: '2026-11-03', shiftName: 'Night' }),
      AS_OF,
    );
    expect(view).toMatchObject({
      productionDate: '2026-11-03',
      shiftName: 'Night',
    });
  });

  it('reads null for an event the rule could not date', () => {
    const view = toProductionEventV2View(eventOf({}), AS_OF);
    expect(view).toMatchObject({ productionDate: null, shiftName: null });
  });
});

/** Task 5.14 (decision 15): a PLA message's partial split shows the share nobody has coded yet. */
describe('toProductionEventV2View uncoded share', () => {
  it('a stored 0.5 + 0.35 partial reads uncodedShare 0.15, its shares with their tonnes', () => {
    const view = toProductionEventV2View(
      eventOf({
        quantity: 54,
        reasonWeights: [
          { reasonCodeId: 'r-feed', weight: '0.50000000' },
          { reasonCodeId: 'r-screen', weight: '0.35000000' },
        ],
      }),
      AS_OF,
    );
    expect(view.uncodedShare).toBe('0.15000000');
    expect(view.reasonWeights?.map((w) => w.quantity)).toEqual(['27', '18.9']);
  });

  it('a complete split or none reads null', () => {
    const complete = eventOf({
      reasonCodeId: 'r-feed',
      reasonWeights: [
        { reasonCodeId: 'r-feed', weight: '0.65000000' },
        { reasonCodeId: 'r-screen', weight: '0.35000000' },
      ],
    });
    expect(toProductionEventV2View(complete, AS_OF).uncodedShare).toBeNull();
    expect(toProductionEventV2View(eventOf({}), AS_OF).uncodedShare).toBeNull();
  });
});
