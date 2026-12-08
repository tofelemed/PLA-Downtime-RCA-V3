import { describe, expect, it } from 'vitest';
import { offenders, sourceFiles } from '@/test/source-scan';

/**
 * P8 8.1a: the PI connector is deleted (owner decision 13). No source file keeps its connection form, source-type
 * picker, discovery and sample panel, pull-job form, sample hook or the `/piwebapi` proxy path.
 */
const PI_CONNECTOR = /pi-connection-fields|integration-console\/discovery\/|job-create-form|source-type-picker|useConnectionSample|useSourceSample|piwebapi/i;
/** P8 8.1b: external reports, their CSV import and source status rules are deleted (I17 moot). */
const EXTERNAL_REPORTS = /status-mappings\/|useExternalReports|useStatusMappings|external-reports|STATUS_MAPPINGS_PATH|canReviewSourceStatusRules/;
/** P8 8.1c: the contract-v1 MQTT profile kinds are deleted; `gateway` is the only payload profile kind. */
const V1_PROFILE_KINDS = /interval_event_json|measurement_json|state_json|kind === 'feeds'|topicTemplate|availabilityTopic|legacy_profile_switched_off|mqtt-legacy-parked/;
/** P8 8.1d: attribute, source and hierarchy mappings are deleted, and with them the legacy-intake switch. */
const MAPPINGS = /integration-console\/mapping\/|source-mapping-editor|useSourceMappings|legacyIntakeEnabled|useLegacyIntakeEnabled|NEW_MAPPING_PATH|mappingPath/;
/** P8 8.2d: the statement's `transitionExcess` sum and the review-item kind `declared_window_mismatch` are gone. */
const COMPATIBILITY_PATHS = /transitionExcess|declared_window_mismatch/;
const THIS_FILE = 'src/features/integration-console/legacy-intake-removed.test.ts';

describe('legacy intake removed (P8)', () => {
  it('the scan reads the frontend sources', () => {
    expect(sourceFiles().length).toBeGreaterThan(100);
  });

  it('8.1a: nothing of the PI connector is left in the frontend', () => {
    expect(offenders([PI_CONNECTOR])).toEqual([]);
  });

  it('8.1b: nothing of external reports or source status rules is left in the frontend', () => {
    expect(offenders([EXTERNAL_REPORTS])).toEqual([]);
  });

  it('8.1c: nothing of the contract-v1 MQTT profile kinds is left in the frontend', () => {
    expect(offenders([V1_PROFILE_KINDS])).toEqual([]);
  });

  it('8.1d: nothing of the mappings or the legacy-intake switch is left in the frontend', () => {
    expect(offenders([MAPPINGS])).toEqual([]);
  });

  it('8.2d: no removed compatibility name is left in the frontend, tests included', () => {
    expect(offenders([COMPATIBILITY_PATHS], { includeTests: true, except: [THIS_FILE] })).toEqual([]);
  });
});
