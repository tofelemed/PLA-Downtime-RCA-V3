import { Type } from '@nestjs/common';
import { IntegrationModule } from '../integration/integration.module';
import { PISyncJobModule } from '../pi-sync-job/pi-sync-job.module';
import { legacyIntakeEnabled } from './legacy-intake';

/**
 * The PI modules of the API and worker roots, loaded only while `LEGACY_INTAKE_ENABLED` is on (P3 3.2). A separate
 * file from `legacy-intake.ts`: the connection service imports that one, and `IntegrationModule` loads the service's
 * module, so importing the modules there would be a cycle.
 */
export function legacyIntakeModules(): Array<Type<unknown>> {
  return legacyIntakeEnabled() ? [IntegrationModule, PISyncJobModule] : [];
}
