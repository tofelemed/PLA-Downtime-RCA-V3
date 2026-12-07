import { grepSources, sourceFiles } from '../../test/support/source-scan';
import { CODE_LIBRARIES } from '../code-library/code-library-kind';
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
    // the profile's `legacy_values` keeps the 2.2 seed's review record (`idealCycleTime`); the profile owns it
    expect(
      grepSources(pattern, {
        except: [
          'src/database/migrations/',
          'src/profiles/entities/production-profile.entity.ts',
        ],
      }),
    ).toEqual([]);
  });
});
