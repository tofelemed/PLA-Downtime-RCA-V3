import { ChangeRow } from './change-types';
import { familySource } from './family-changes';
import { changeSetOf, headlineOf } from './field-diff';
import { WORKFLOW_CHANGE_KINDS } from './workflow-changes';

/** The inbox line of one pending record against its predecessor, as the approval inbox reads it. */
function headline(kind: string, after: ChangeRow, before: ChangeRow | null) {
  const family = WORKFLOW_CHANGE_KINDS[kind];
  const project = family.project ?? ((row: ChangeRow) => row);
  const source = familySource(family, {
    id: 'pending',
    after: project(after),
    before: before ? project(before) : null,
  });
  return headlineOf(changeSetOf(source), source.headlineKeys);
}

const ORDER = {
  primarySource: 'pi_output_ef',
  fallback: { source: 'pi_counter', conditions: ['primary_stale'] },
  measurementHierarchy: {
    entries: [
      { rank: 1, source: 'pi_output_ef' },
      { rank: 2, source: 'manual' },
    ],
  },
};
const policy = (body: object, effectiveFrom: string): ChangeRow => ({
  body,
  effectiveFrom,
});

describe('inbox lines of the policy workflows (UI review 41.10)', () => {
  it('loss accounting: the identity tolerance reads in tonnes', () => {
    const before = policy({ grain: 'day', identityTolerance: 0 }, '2026-11-01');
    const after = policy(
      { grain: 'day', identityTolerance: 0.5 },
      '2026-11-01',
    );
    expect(headline('loss-accounting', after, before)).toMatchObject({
      key: 'body.identityTolerance',
      label: 'Identity tolerance',
      before: '0',
      after: '0.5',
      unit: 't',
      format: 'number',
      changed: true,
    });
  });

  it('source priority: a version that keeps the order and only moves its start has no line', () => {
    const before = policy(ORDER, '2026-11-12T07:54:00Z');
    const after = policy(ORDER, '2026-11-15T04:22:00Z');
    expect(headline('source-authority', after, before)).toBeNull();
  });

  it('source priority: the line names what changes in the order, the primary source first', () => {
    const before = policy(ORDER, '2026-11-12T07:54:00Z');
    const swapped = {
      ...ORDER,
      primarySource: 'manual',
      fallback: { ...ORDER.fallback, source: 'pi_output_ef' },
    };
    expect(
      headline('source-authority', policy(swapped, '2026-11-15'), before),
    ).toMatchObject({
      key: 'body.primarySource',
      before: 'pi_output_ef',
      after: 'manual',
    });
    const reranked = {
      ...ORDER,
      measurementHierarchy: {
        entries: [...ORDER.measurementHierarchy.entries].reverse(),
      },
    };
    expect(
      headline('source-authority', policy(reranked, '2026-11-15'), before)?.key,
    ).toBe('body.measurementHierarchy.entries.0.rank');
  });

  it('quality disposition: a new disposition leaves out the class and lot its title states', () => {
    const row = {
      dispositionClass: 'downgrade',
      lotCode: 'DEMO-L-D118',
      quantity: '2.5',
      uom: 't',
    };
    expect(headline('disposition', row, null)).toMatchObject({
      key: 'quantity',
      after: '2.5',
      unit: 't',
    });
  });

  it('quality disposition: a superseding disposition still shows a class change', () => {
    const before = {
      dispositionClass: 'scrap',
      lotCode: 'L1',
      quantity: '2.5',
      uom: 't',
    };
    const after = { ...before, dispositionClass: 'downgrade' };
    expect(headline('disposition', after, before)).toMatchObject({
      key: 'dispositionClass',
      before: 'scrap',
      after: 'downgrade',
    });
  });
});
