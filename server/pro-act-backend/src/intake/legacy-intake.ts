import { UnprocessableEntityException } from '@nestjs/common';
import { appConfig } from '../config/app-config';
import { SourceType } from './envelope/canonical-envelope';

/**
 * The legacy intake switch (P3 3.2, decision 13): PI Web API, external reports (CSV import), attribute mappings and
 * the legacy MQTT profile kinds run only while `LEGACY_INTAKE_ENABLED` is on; off (the default), the MQTT gateway is
 * the only OT source. Phase 8 deletes the switched-off code. The Nest modules it gates are listed in
 * `legacy-intake-modules.ts`, which only the root modules import (this file is imported by services those modules
 * load, so it imports no module).
 */
export function legacyIntakeEnabled(): boolean {
  return appConfig().LEGACY_INTAKE_ENABLED;
}

/** Source types that exist only on the legacy intake path. */
const LEGACY_SOURCE_TYPES: ReadonlySet<SourceType> = new Set(['pi_web_api']);

/** A connection of a switched-off source type is refused before it is validated or saved (create and update). */
export function assertSourceTypeOn(sourceType: SourceType): void {
  if (!LEGACY_SOURCE_TYPES.has(sourceType) || legacyIntakeEnabled()) return;
  throw new UnprocessableEntityException({
    code: 'SOURCE_TYPE_SWITCHED_OFF',
    message: `Source type ${sourceType} is switched off (LEGACY_INTAKE_ENABLED); plant data comes through the MQTT gateway`,
  });
}

/**
 * Activating a connection of a switched-off source type is refused like creating one (an update that changes no
 * `endpointConfig` is not otherwise validated); a deactivation, or any other change, still passes.
 */
export function assertActivationOn(
  sourceType: SourceType,
  change: { isActive?: boolean },
): void {
  if (change.isActive === true) assertSourceTypeOn(sourceType);
}

/**
 * Source types whose pull jobs the runner does not claim: while the switch is off their stored jobs stay queued,
 * untouched (no retries, no `failed`), and run again once it is on.
 */
export function switchedOffSourceTypes(): SourceType[] {
  return legacyIntakeEnabled() ? [] : [...LEGACY_SOURCE_TYPES];
}
