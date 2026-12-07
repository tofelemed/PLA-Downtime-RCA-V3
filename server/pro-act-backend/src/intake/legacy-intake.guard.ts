import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';
import { legacyIntakeEnabled } from './legacy-intake';

/**
 * Routes of a switched-off intake path (external reports, attribute mappings) answer 404 `LEGACY_INTAKE_OFF` while
 * `LEGACY_INTAKE_ENABLED` is off (P3 3.2). Runs after the global authentication and role guards.
 */
@Injectable()
export class LegacyIntakeGuard implements CanActivate {
  canActivate(): boolean {
    if (legacyIntakeEnabled()) return true;
    throw new NotFoundException({
      code: 'LEGACY_INTAKE_OFF',
      message: 'This intake path is switched off (LEGACY_INTAKE_ENABLED)',
    });
  }
}
