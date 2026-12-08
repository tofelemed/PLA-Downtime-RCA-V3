import { appConfig } from '../config/app-config';

/**
 * The legacy intake switch (P3 3.2, decision 13): attribute mappings run only while `LEGACY_INTAKE_ENABLED` is on;
 * the MQTT gateway is the only OT source. Phase 8 deletes the switched-off code (PI in 8.1a, external reports in
 * 8.1b, the contract-v1 MQTT profile kinds in 8.1c).
 */
export function legacyIntakeEnabled(): boolean {
  return appConfig().LEGACY_INTAKE_ENABLED;
}
