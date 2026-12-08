import { grepSources, sourceFiles } from '../../test/support/source-scan';
import { rejectedFields } from '../../test/support/dto-validation';
import { HierarchyEntryDto } from '../v2/source-authority/source-authority-v2.dto';
import { CreateConnectionV2Dto } from '../v2/intake/connection-v2.dto';

/**
 * Phase 8 deletions (owner decision 13): the legacy intake paths are gone from the source. Each task adds its own
 * case; an `except` entry names why it stays.
 */
describe('legacy intake removed (P8)', () => {
  it('the scan is not empty', () => {
    expect(sourceFiles()).toContain('src/main.ts');
  });

  it('no PI connector code is left (8.1a; I14 moot)', () => {
    expect(
      grepSources(
        /from '[./]*(integration|pi-sync-job|pi-proxy|pi-connection|pi-sync-watermark)\/|PiWebApi|legacyEnvInt|legacyIntakeModules|assertSourceTypeOn|JobRunnerService|INTAKE_READ_TIMEOUT_MS|INTAKE_MAX_RETRIES/,
        // applied migrations keep the PI tables they created and dropped
        { except: ['src/database/migrations/'] },
      ),
    ).toEqual([]);
  });

  it('no external-report, CSV import or source-status-rule code is left (8.1b; I17 moot)', () => {
    expect(
      grepSources(
        /ExternalReport|external-report|externalLineCandidate|importCsv|reportsFromCsv|SourceStatusMapping|source_status_mappings|IMPORT_SOURCE/,
        // applied migrations keep the tables they created and dropped
        { except: ['src/database/migrations/'] },
      ),
    ).toEqual([]);
  });

  it('a new connection is MQTT only: pi_web_api is refused at the boundary (8.1a)', async () => {
    const body = { displayName: 'Marun PI', endpointConfig: {} };
    expect(
      await rejectedFields(CreateConnectionV2Dto, {
        ...body,
        sourceType: 'pi_web_api',
      }),
    ).toEqual(['sourceType']);
    expect(
      await rejectedFields(CreateConnectionV2Dto, {
        ...body,
        sourceType: 'mqtt',
      }),
    ).toEqual([]);
  });

  it('no contract-v1 profile code is left (8.1c)', () => {
    expect(
      grepSources(
        /interval_event_json|measurement_json|state_json|kind === 'feeds'|feeds\.decoder|MqttPlaFeedHandler|MqttDowntimeFeedHandler|MqttIntervalEventHandler|MqttStateHandler|(availability|interval-event|measurement|state)\.v1\.schema|LEGACY_PROFILE_KINDS|legacy_profile_switched_off/,
        { except: ['src/database/migrations/'] },
      ),
    ).toEqual([]);
  });

  it('no mapping module and no legacy-intake flag is left (8.1d)', () => {
    expect(
      grepSources(
        /attribute-mapping|AttributeMapping|source-mapping\/|SourceMapping|hierarchy-mapping|HierarchyMapping|pi-mapping|af-binding|FrameIngestService|LEGACY_INTAKE_ENABLED|legacyIntake|LegacyIntakeGuard|LEGACY_INTAKE_OFF/,
        { except: ['src/database/migrations/'] },
      ),
    ).toEqual([]);
  });

  it('no removed compatibility path is left (8.2d)', () => {
    expect(
      grepSources(
        /production_losses_v|loss_categories_v|oee_summaries_v|declared_window_mismatch|transitionExcess|recordedEvents/,
        // applied migrations keep the views and the review-item kind they created and dropped
        { except: ['src/database/migrations/'] },
      ),
    ).toEqual([]);
  });

  it('a new source-authority rank names mqtt or manual only (8.1a)', async () => {
    const entry = {
      rank: 1,
      sourceClass: 'calibrated_primary',
      boundary: 'reactor_outlet',
    };
    for (const source of ['pi_counter', 'pi_rate', 'pi_output_ef']) {
      expect(
        await rejectedFields(HierarchyEntryDto, { ...entry, source }),
      ).toEqual(['source']);
    }
    for (const source of ['mqtt', 'manual']) {
      expect(
        await rejectedFields(HierarchyEntryDto, { ...entry, source }),
      ).toEqual([]);
    }
  });
});
