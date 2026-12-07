import { describe, expect, it } from 'vitest';
import { catalogEventTypeOptions, mappingSaveBody } from './mapping-event-type';

/** P3 fix wave (D13 recovery): the mapping editor names the event type of a template no mapping names. */
describe('mapping event type', () => {
  const templates = [
    { name: 'Production Loss', eventType: 'ProductionLoss', defaultRules: [] },
    { name: 'Rate Loss', eventType: 'ProductionLoss', defaultRules: [] },
    { name: 'IOW Excursion', eventType: 'IOW', defaultRules: [] },
  ];

  it('offers each catalog event type once, sorted', () => {
    expect(catalogEventTypeOptions(templates)).toEqual([
      { value: 'IOW', label: 'IOW' },
      { value: 'ProductionLoss', label: 'ProductionLoss' },
    ]);
  });

  it('saves the chosen event type with the changed rules; none chosen sends none', () => {
    const rule = { sourceAttr: 'Q', targetField: 'quantity', type: 'number' as const };
    expect(mappingSaveBody({ templateName: 'V1 Loss', connectionId: 'c1', changed: [rule], eventType: 'ProductionLoss' })).toEqual({
      templateName: 'V1 Loss',
      connectionId: 'c1',
      fieldRules: [rule],
      eventType: 'ProductionLoss',
    });
    expect(mappingSaveBody({ templateName: 'V1 Loss', connectionId: 'c1', changed: [], eventType: '' })).toEqual({
      templateName: 'V1 Loss',
      connectionId: 'c1',
      fieldRules: [],
    });
  });

  it('never sends an event type the contract does not know (the server would refuse it 400)', () => {
    expect(mappingSaveBody({ templateName: 'V1 Loss', connectionId: 'c1', changed: [], eventType: 'Nope' })).not.toHaveProperty('eventType');
  });
});
