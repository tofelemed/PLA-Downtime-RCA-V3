import { call } from './downtime-world';

/**
 * Legacy intake (PI Web API, attribute mappings, source mappings, external daily-production reports, the legacy MQTT
 * profile kinds) is off by default since P3 3.2 (`LEGACY_INTAKE_ENABLED=false`): the console hides the PI source type
 * and the Source mappings tab, and the routes answer 404 `LEGACY_INTAKE_OFF`. The contract 1.0 gateway has no PI or
 * mapping journey (the data engineering team owns PI → MQTT), so these journeys run only on a stack started with
 * legacy intake on, until Phase 8 deletes the path.
 */
export const LEGACY_INTAKE_SKIP =
  'Legacy intake is off since P3 3.2 (no PI source type, Source mappings tab, attribute mappings or external reports); ' +
  'this journey runs on the P8 "legacy-intake-on stack" (LEGACY_INTAKE_ENABLED=true) until Phase 8 deletes the path';

/** `GET /v2/intake/capabilities`: true only when the server runs the legacy intake paths. */
export async function legacyIntakeEnabled(token: string): Promise<boolean> {
  const capabilities = await call<{ legacyIntakeEnabled?: boolean }>(token, 'GET', '/v2/intake/capabilities');
  if (capabilities.status !== 200) throw new Error(`GET /v2/intake/capabilities: ${capabilities.status}`);
  return capabilities.body.legacyIntakeEnabled === true;
}
