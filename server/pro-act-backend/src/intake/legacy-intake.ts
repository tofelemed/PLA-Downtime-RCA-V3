import { appConfig } from '../config/app-config';

/**
 * The legacy intake switch (P3 3.2, decision 13): external reports (CSV import), attribute mappings and the legacy
 * MQTT profile kinds run only while `LEGACY_INTAKE_ENABLED` is on; off (the default), the MQTT gateway is the only
 * OT source. Phase 8 deletes the switched-off code (PI went in 8.1a).
 */
export function legacyIntakeEnabled(): boolean {
  return appConfig().LEGACY_INTAKE_ENABLED;
}
