import { describe, expect, it } from 'vitest';
import {
  bufferLevelCreateBody,
  emptyBufferLevelForm,
  emptyFlowRouteForm,
  flowRouteCreateBody,
  routeKeyOf,
  uomOfBuffer,
  validateBufferLevelForm,
  validateFlowRouteForm,
} from './plant-flow-form-model';
import { PROPORTIONAL_SUPPLY_TEXT, roleText } from './flow-route-text';

const TZ = 'Asia/Tehran';

describe('plant flow forms (SME E2)', () => {
  it('asks for two different units and, with a buffer, its unit, a positive draw and the refill rate', () => {
    const errors = validateFlowRouteForm({ ...emptyFlowRouteForm(), fromUnitId: 'u1', toUnitId: 'u1', usableInventory: '100', inventoryUom: ' ', drawRatePerHour: null }, TZ);
    expect(Object.keys(errors).sort()).toEqual(['drawRatePerHour', 'effectiveFrom', 'inventoryUom', 'refillRatePerHour', 'toUnitId']);
    expect(errors.refillRatePerHour).toBe('Enter the refill rate');
  });

  it('7.7b (F04): a blank share sends feedShare null (a required feed); 0.5 is kept as a string; 1.5 is refused', () => {
    const base = { ...emptyFlowRouteForm(), fromUnitId: 'u1', toUnitId: 'u2', effectiveFrom: '2026-10-01T06:00' };
    expect(flowRouteCreateBody(base, TZ).feedShare).toBeNull();
    expect(flowRouteCreateBody({ ...base, feedShare: '0.5' }, TZ).feedShare).toBe('0.5');
    expect(flowRouteCreateBody({ ...base, routeRole: 'alternate', feedShare: '0.5' }, TZ).feedShare).toBeNull();
    expect(validateFlowRouteForm({ ...base, feedShare: '1.5' }, TZ).feedShare).toBeDefined();
  });

  it('builds the exact route body; a direct route sends no buffer unit or draw', () => {
    const direct = flowRouteCreateBody({ ...emptyFlowRouteForm(), fromUnitId: 'u1', toUnitId: 'u2', effectiveFrom: '2026-10-01T06:00' }, TZ);
    expect(Object.keys(direct).sort()).toEqual(
      [
        'bufferName',
        'drawRatePerHour',
        'effectiveFrom',
        'effectiveTo',
        'feedShare',
        'fromUnitId',
        'inventoryUom',
        'maxOperatingLevel',
        'minOperatingLevel',
        'refillRatePerHour',
        'routeRole',
        'toUnitId',
        'usableInventory',
      ].sort(),
    );
    expect(direct).toMatchObject({ inventoryUom: null, drawRatePerHour: null, routeRole: 'feed', effectiveFrom: '2026-10-01T02:30:00.000Z' });
    const buffered = flowRouteCreateBody({ ...emptyFlowRouteForm(), fromUnitId: 'u1', toUnitId: 'u2', usableInventory: '100', drawRatePerHour: '20', refillRatePerHour: '14', effectiveFrom: '2026-10-01T06:00' }, TZ);
    expect(buffered).toMatchObject({ usableInventory: '100', inventoryUom: 't', drawRatePerHour: '20', refillRatePerHour: '14' });
  });

  it('7.7b: the role column says Required feed for a feed without a share; the form says slowdowns pass on in proportion', () => {
    expect(roleText({ routeRole: 'feed', feedShare: null })).toBe('Required feed');
    expect(roleText({ routeRole: 'feed', feedShare: '0.5' })).toBe('Feed, share 0.5');
    expect(roleText({ routeRole: 'alternate', feedShare: null })).toBe('Alternate');
    expect(PROPORTIONAL_SUPPLY_TEXT).toBe('An upstream slowdown passes on in proportion: there is no yield factor.');
  });

  it('records a level against the chosen buffer', () => {
    const values = { ...emptyBufferLevelForm(), routeKey: routeKeyOf({ fromUnitId: 'u1', toUnitId: 'u2' }), observedAt: '2026-10-01T06:00', level: '60' };
    expect(validateBufferLevelForm(values, TZ)).toEqual({});
    expect(bufferLevelCreateBody(values, TZ)).toEqual({ fromUnitId: 'u1', toUnitId: 'u2', observedAt: '2026-10-01T02:30:00.000Z', level: '60', uom: 't', source: 'manual' });
  });

  // page 48 ruling 22: choosing a buffer prefills its route's inventory unit
  it('the inventory unit of a chosen buffer, none for an unknown one', () => {
    const options = [{ value: 'u1|u2', label: 'Reactor → Extruder', uom: 'm3' }];
    expect(uomOfBuffer(options, 'u1|u2')).toBe('m3');
    expect(uomOfBuffer(options, 'u9|u2')).toBeNull();
  });
});
