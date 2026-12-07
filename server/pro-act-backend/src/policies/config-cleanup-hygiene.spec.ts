import { grepSources, sourceFiles } from '../../test/support/source-scan';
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
});
