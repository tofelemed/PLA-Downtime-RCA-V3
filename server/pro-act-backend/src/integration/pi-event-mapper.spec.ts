import { NO_TEMPLATE_KEY } from '../attribute-mapping/event-field-catalog';
import { parseTenantMappingRules, resolveEventType } from './pi-event-mapper';

/** D13: a template no mapping names has no event type; it is never a production loss by default. */
describe('resolveEventType', () => {
  it('a template no mapping names resolves to no event type', () => {
    expect(
      resolveEventType('Vibration Alarm', parseTenantMappingRules(null)),
    ).toBeNull();
  });

  it('resolves a catalog template to its event type', () => {
    expect(
      resolveEventType('IOW Deviation', parseTenantMappingRules(null)),
    ).toBe('IOW');
  });

  it('resolves a frame without a template through the no-template entry', () => {
    const mapping = parseTenantMappingRules(null);
    expect(resolveEventType('', mapping)).toBe(
      mapping.templateToEventType[NO_TEMPLATE_KEY],
    );
    expect(resolveEventType(null, mapping)).not.toBeNull();
  });

  it('resolves a template the tenant maps in its legacy rules', () => {
    const mapping = parseTenantMappingRules(
      JSON.stringify({ templateToEventType: { 'Vibration Alarm': 'APM' } }),
    );
    expect(resolveEventType('Vibration Alarm', mapping)).toBe('APM');
  });

  it('never resolves an object prototype member as an event type', () => {
    expect(
      resolveEventType('constructor', parseTenantMappingRules(null)),
    ).toBeNull();
  });
});
