import { grepSources, sourceFiles } from '../../test/support/source-scan';

/** C04 / C05 hygiene: a read never seeds a plant rule or the valuation policy; only plant creation drafts them (6.3a, 6.3b). */
describe('no first-use policy seed', () => {
  it('no 1970 policy seed and no policy INSERT remain outside the seed module and migrations', () => {
    expect(sourceFiles()).toContain('src/main.ts');
    expect(
      grepSources(/INSERT INTO "accounting_policies"[^`]*'1970-01-01/, {
        except: ['src/database/migrations/'],
      }),
    ).toEqual([]);
    expect(
      grepSources(/INSERT INTO "accounting_policies"/, {
        except: [
          'src/database/migrations/',
          'src/policies/plant-policy-seeds.ts',
        ],
      }),
    ).toEqual([]);
  });

  it('the scan sees the seed module, so the patterns can match', () => {
    expect(grepSources(/INSERT INTO "accounting_policies"/)).toContain(
      'src/policies/plant-policy-seeds.ts',
    );
  });
});
