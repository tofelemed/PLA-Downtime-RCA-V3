import { rejectedFields } from '../../../test/support/dto-validation';
import { FlowRouteCreateDto } from './plant-flow-v2.dto';

const ROUTE_DRY1_TO_EXTRUDER1 = {
  fromUnitId: '11111111-1111-4111-8111-111111111111',
  toUnitId: '22222222-2222-4222-8222-222222222222',
  routeRole: 'feed',
  effectiveFrom: '2026-11-01T02:30:00Z',
};

describe('flow route body after P6 (C07, decision 22)', () => {
  it('a route body with yieldFactor is 400 naming it', async () => {
    expect(
      await rejectedFields(FlowRouteCreateDto, {
        ...ROUTE_DRY1_TO_EXTRUDER1,
        yieldFactor: '1',
      }),
    ).toEqual(['yieldFactor']);
    expect(
      await rejectedFields(FlowRouteCreateDto, ROUTE_DRY1_TO_EXTRUDER1),
    ).toEqual([]);
  });
});

describe('flow route feed share and refill rate (7.7b, F04, F05)', () => {
  it('takes a feed share in (0, 1] or null; 0, 0.0, 1.5 and 9 decimals are 400 naming feedShare', async () => {
    for (const feedShare of ['0.5', '0.50', '1', '1.0', '0.00000001', null]) {
      expect(
        await rejectedFields(FlowRouteCreateDto, {
          ...ROUTE_DRY1_TO_EXTRUDER1,
          feedShare,
        }),
      ).toEqual([]);
    }
    for (const feedShare of ['0', '0.0', '1.5', '0.123456789', '-0.5']) {
      expect(
        await rejectedFields(FlowRouteCreateDto, {
          ...ROUTE_DRY1_TO_EXTRUDER1,
          feedShare,
        }),
      ).toEqual(['feedShare']);
    }
  });

  it('takes a refill rate as a decimal string or null', async () => {
    expect(
      await rejectedFields(FlowRouteCreateDto, {
        ...ROUTE_DRY1_TO_EXTRUDER1,
        refillRatePerHour: '14',
      }),
    ).toEqual([]);
    expect(
      await rejectedFields(FlowRouteCreateDto, {
        ...ROUTE_DRY1_TO_EXTRUDER1,
        refillRatePerHour: 'fast',
      }),
    ).toEqual(['refillRatePerHour']);
  });
});
