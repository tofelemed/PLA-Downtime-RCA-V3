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
