import { describe, expect, it } from 'vitest';
import { offenders, sourceFiles } from '@/test/source-scan';

/**
 * P8 8.1a: the PI connector is deleted (owner decision 13). No source file keeps its connection form, source-type
 * picker, discovery and sample panel, pull-job form, sample hook or the `/piwebapi` proxy path.
 */
const PI_CONNECTOR = /pi-connection-fields|integration-console\/discovery\/|job-create-form|source-type-picker|useConnectionSample|useSourceSample|piwebapi/i;
/** P8 8.1b: external reports, their CSV import and source status rules are deleted (I17 moot). */
const EXTERNAL_REPORTS = /status-mappings\/|useExternalReports|useStatusMappings|external-reports|STATUS_MAPPINGS_PATH|canReviewSourceStatusRules/;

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
});
