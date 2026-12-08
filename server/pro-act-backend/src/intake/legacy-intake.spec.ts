import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { resetAppConfigForTests } from '../config/app-config';
import { legacyIntakeEnabled } from './legacy-intake';
import { LegacyIntakeGuard } from './legacy-intake.guard';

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

    it('is off when the key is unset', () => {
      expect(legacyIntakeEnabled()).toBe(false);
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

    it('opens the guarded routes (the MQTT profile kinds went in P8 8.1c, payload-profile.spec.ts)', () => {
      expect(legacyIntakeEnabled()).toBe(true);
      expect(new LegacyIntakeGuard().canActivate()).toBe(true);
    });
  });
});
