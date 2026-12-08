import { grepSources, sourceFiles } from '../../test/support/source-scan';
import {
  CODE_LIBRARIES,
  CODE_MAPPING_RULE_KINDS,
} from '../code-library/code-library-kind';
import { RULE_KINDS } from '../rules/grammar/rule-catalog';

/** P6 configuration cleanup (C07, decision 22): fields, kinds and columns nothing reads stay deleted. */
describe('configuration cleanup hygiene', () => {
  it('no unread OEE field, route yield or unapplied rule kind remains in src', () => {
    expect(sourceFiles()).toContain('src/main.ts');
    expect(
      grepSources(
        /maxUnknownShare|idealTimeWeighting|reconciledOeeTileEnabled|streamCombinationRule|yieldFactor|yield_factor|status_derivation|statusLabel/,
        { except: ['src/database/migrations/'] },
      ),
    ).toEqual([]);
    expect(RULE_KINDS).toEqual(['coding_default', 'rca_trigger_hint']);
  });

  it('the scan sees the migration that drops them, so the pattern can match', () => {
    expect(grepSources(/yield_factor/)).toContain(
      'src/database/migrations/1795300100000-DropUnreadPolicyConfig.ts',
    );
  });

  it('loss category definitions and failure code groups are gone from code and routes', () => {
    const pattern =
      /LossCategoryDef|FailureCodeGroup|loss_category_def|failure_code_group|loss-category-defs|failure-code-groups/;
    expect(grepSources(pattern)).toContain(
      'src/database/migrations/1795300200000-DropLossCategoryAndFailureGroups.ts',
    );
    expect(
      grepSources(pattern, {
        except: ['src/database/migrations/', 'src/database/legacy/'],
      }),
    ).toEqual([]);
    expect(CODE_LIBRARIES).not.toContain('failure');
    expect(CODE_LIBRARIES).not.toContain('loss_category');
    expect(CODE_LIBRARIES).toContain('reason');
  });

  it('no unit or product legacy field remains', () => {
    const pattern =
      /idealCycleTime|ideal_cycle_time|legacyStandardCost|standard_rate|\bstandardCost\b/;
    expect(grepSources(pattern)).toContain(
      'src/database/migrations/1795300300000-DropUnitProductLegacyFields.ts',
    );
    // the profile's `legacy_values` keeps the 2.2 seed's review record (`idealCycleTime`); the profile owns it, and
    // its v2 view describes that record for the OpenAPI snapshot (P7 review M7)
    expect(
      grepSources(pattern, {
        except: [
          'src/database/migrations/',
          'src/profiles/entities/production-profile.entity.ts',
          'src/v2/profiles/profile-v2.view.ts',
        ],
      }),
    ).toEqual([]);
  });

  it('no raw SQL reads the dropped unit of measure columns (typecheck covers entity properties only)', () => {
    const pattern = /unit_of_measure/;
    expect(grepSources(pattern)).toContain(
      'src/database/migrations/1795300300000-DropUnitProductLegacyFields.ts',
    );
    // the v1 legacy DDL is the frozen record of the dropped v1 tables
    expect(
      grepSources(pattern, {
        except: ['src/database/migrations/', 'src/database/legacy/'],
      }),
    ).toEqual([]);
  });

  it('cost per hour lives only in valuation rates', () => {
    const pattern =
      /costPerHour|cost_per_hour|costPerUnit|cost_per_unit|costBasis|cost_basis|impact_to_valuation/;
    expect(grepSources(pattern)).toContain(
      'src/database/migrations/1795300500000-CostCodeCostColumns.ts',
    );
    expect(
      grepSources(pattern, {
        except: [
          'src/database/migrations/',
          'src/profiles/',
          'src/valuation/',
          'src/domain/valuation/',
          'src/v2/profiles/',
          'src/v2/valuation/',
          // `cost_per_hour` here is the valuation basis / stored view of a valuation rate (decision 23)
          'src/domain/profiles/profile.types.ts',
          'src/common/domain-events/domain-event-schemas.ts',
          'src/v2/pla-reports/pla-reports.dto.ts',
          'src/v2/reports/loss-value-v2.dto.ts',
        ],
      }),
    ).toEqual([]);
    expect(CODE_MAPPING_RULE_KINDS).toEqual([
      'reason_to_oee',
      'reason_to_schedule_class',
      'reason_to_impact',
    ]);
  });

  it('no feature-flag code remains (6.7a)', () => {
    const pattern = /FeatureFlag|feature_flags|feature-flags|featureFlags/;
    expect(grepSources(pattern)).toContain(
      'src/database/migrations/1795300800000-DropFeatureFlags.ts',
    );
    expect(
      grepSources(pattern, { except: ['src/database/migrations/'] }),
    ).toEqual([]);
  });
});

/** P6 Task 6.4d (C07): OEE codes (the reason default owns the OEE class) and unread cadence settings are gone. */
describe('OEE codes and cadence settings deleted (6.4d)', () => {
  it('no OEE code or cadence field remains', () => {
    // the RCA knowledge base's `oeeCodes` are free-text tags of a lesson, not the deleted library
    expect(
      grepSources(
        /oeeCode(?!s)|OEECode|oee_code(?!s)|oee-codes|cadenceSeconds|cadence_seconds/,
        { except: ['src/database/migrations/', 'src/database/legacy/'] },
      ),
    ).toEqual([]);
    expect(CODE_LIBRARIES).not.toContain('oee');
  });
});
