import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { resetAppConfigForTests } from '../config/app-config';
import { IntegrationModule } from '../integration/integration.module';
import { PISyncJobModule } from '../pi-sync-job/pi-sync-job.module';
import {
  parseMqttConfig,
  validateMqttConfig,
} from './adapters/mqtt/mqtt-config';
import { exampleMqttConfig } from './adapters/mqtt/mqtt-config.example';
import { validatePayloadProfile } from './adapters/mqtt/payload-profile';
import {
  assertActivationOn,
  assertSourceTypeOn,
  legacyIntakeEnabled,
  switchedOffSourceTypes,
} from './legacy-intake';
import { LegacyIntakeGuard } from './legacy-intake.guard';
import { legacyIntakeModules } from './legacy-intake-modules';

const SWITCHED_OFF =
  'payloadProfile.kind: PROFILE_KIND_SWITCHED_OFF (feeds; LEGACY_INTAKE_ENABLED is off)';

function withFlag(value: string | undefined): void {
  if (value === undefined) delete process.env.LEGACY_INTAKE_ENABLED;
  else process.env.LEGACY_INTAKE_ENABLED = value;
  resetAppConfigForTests();
}

function codeOf(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    if (error instanceof Error && 'getResponse' in error) {
      return (error as UnprocessableEntityException).getResponse();
    }
    throw error;
  }
  return null;
}

describe('LEGACY_INTAKE_ENABLED (P3 3.2)', () => {
  const original = process.env.LEGACY_INTAKE_ENABLED;
  afterEach(() => withFlag(original));

  describe('off (the default)', () => {
    beforeEach(() => withFlag(undefined));

    it('loads no PI module and refuses legacy kinds when the flag is off', () => {
      expect(legacyIntakeModules()).toEqual([]);
      expect(
        validatePayloadProfile({ kind: 'feeds', feeds: [] }, []),
      ).toContain(SWITCHED_OFF);
    });

    it('is off when the key is unset', () => {
      expect(legacyIntakeEnabled()).toBe(false);
    });

    it('refuses every legacy MQTT kind with only the switched-off problem', () => {
      for (const kind of [
        'interval_event_json',
        'measurement_json',
        'state_json',
        'availability',
      ]) {
        expect(validatePayloadProfile({ kind }, [])).toEqual([
          `payloadProfile.kind: PROFILE_KIND_SWITCHED_OFF (${kind}; LEGACY_INTAKE_ENABLED is off)`,
        ]);
      }
    });

    it('saving a legacy-kind MQTT configuration is refused, yet a stored one still parses (the host parks it)', () => {
      expect(validateMqttConfig(exampleMqttConfig())).toEqual([
        'payloadProfile.kind: PROFILE_KIND_SWITCHED_OFF (interval_event_json; LEGACY_INTAKE_ENABLED is off)',
      ]);
      expect(parseMqttConfig(exampleMqttConfig()).payloadProfile.kind).toBe(
        'interval_event_json',
      );
    });

    it('a PI connection is 422 SOURCE_TYPE_SWITCHED_OFF; MQTT passes', () => {
      expect(() => assertSourceTypeOn('pi_web_api')).toThrow(
        UnprocessableEntityException,
      );
      expect(codeOf(() => assertSourceTypeOn('pi_web_api'))).toMatchObject({
        code: 'SOURCE_TYPE_SWITCHED_OFF',
      });
      expect(() => assertSourceTypeOn('mqtt')).not.toThrow();
    });

    it('jobs of PI connections are not claimed (they stay queued)', () => {
      expect(switchedOffSourceTypes()).toEqual(['pi_web_api']);
    });

    it('activating a PI connection is 422 SOURCE_TYPE_SWITCHED_OFF; deactivating it and MQTT pass', () => {
      expect(
        codeOf(() => assertActivationOn('pi_web_api', { isActive: true })),
      ).toMatchObject({ code: 'SOURCE_TYPE_SWITCHED_OFF' });
      expect(() =>
        assertActivationOn('pi_web_api', { isActive: false }),
      ).not.toThrow();
      expect(() => assertActivationOn('pi_web_api', {})).not.toThrow();
      expect(() =>
        assertActivationOn('mqtt', { isActive: true }),
      ).not.toThrow();
    });

    it('the guard answers 404 LEGACY_INTAKE_OFF', () => {
      const guard = new LegacyIntakeGuard();
      expect(() => guard.canActivate()).toThrow(NotFoundException);
      expect(codeOf(() => guard.canActivate())).toEqual({
        code: 'LEGACY_INTAKE_OFF',
        message: 'This intake path is switched off (LEGACY_INTAKE_ENABLED)',
      });
    });
  });

  describe('on', () => {
    beforeEach(() => withFlag('true'));

    it('loads the PI modules, accepts the legacy kinds, PI connections and the guarded routes', () => {
      expect(legacyIntakeEnabled()).toBe(true);
      expect(legacyIntakeModules()).toEqual([
        IntegrationModule,
        PISyncJobModule,
      ]);
      expect(
        validatePayloadProfile({ kind: 'feeds', feeds: [] }, []),
      ).not.toContain(SWITCHED_OFF);
      expect(() => assertSourceTypeOn('pi_web_api')).not.toThrow();
      expect(new LegacyIntakeGuard().canActivate()).toBe(true);
      expect(validateMqttConfig(exampleMqttConfig())).toEqual([]);
      expect(switchedOffSourceTypes()).toEqual([]);
      expect(() =>
        assertActivationOn('pi_web_api', { isActive: true }),
      ).not.toThrow();
    });
  });
});
