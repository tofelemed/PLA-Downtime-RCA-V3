import { parseTenantMappingRules } from '../integration/pi-event-mapper';
import { AttributeMappingVersion } from './attribute-mapping-version.entity';
import { MappingProfile } from './attribute-mapping.service';

const version = (
  templateName: string,
  eventType: string | null,
): AttributeMappingVersion =>
  ({
    templateName,
    eventType,
    fieldRules: [],
    version: 1,
  }) as unknown as AttributeMappingVersion;

/** The event type of a template (D13; P3 fix wave: a versioned mapping may name it, so unknown_template is fixable in-app). */
describe('MappingProfile.eventTypeOf', () => {
  const legacy = parseTenantMappingRules(null);

  it('a template no mapping names has no event type', () => {
    expect(
      new MappingProfile(legacy, new Map()).eventTypeOf('V1 Loss'),
    ).toBeNull();
  });

  it('a versioned mapping that names an event type maps an unknown template', () => {
    const profile = new MappingProfile(
      legacy,
      new Map([['V1 Loss', version('V1 Loss', 'ProductionLoss')]]),
    );
    expect(profile.eventTypeOf('V1 Loss')).toBe('ProductionLoss');
  });

  it('a versioned mapping overrides the catalog event type of a known template', () => {
    const profile = new MappingProfile(
      legacy,
      new Map([['Production Loss', version('Production Loss', 'IOW')]]),
    );
    expect(profile.eventTypeOf('Production Loss')).toBe('IOW');
  });

  it('a versioned mapping without an event type keeps the catalog one', () => {
    const profile = new MappingProfile(
      legacy,
      new Map([['Production Loss', version('Production Loss', null)]]),
    );
    expect(profile.eventTypeOf('Production Loss')).toBe('ProductionLoss');
  });
});
