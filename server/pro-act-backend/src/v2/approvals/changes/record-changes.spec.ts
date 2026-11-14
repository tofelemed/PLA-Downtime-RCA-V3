import { EntityManager } from 'typeorm';
import { changeSetOf, headlineOf } from './field-diff';
import { loadRecordChanges } from './record-changes';

/** A manager whose query builder answers every read with the given rows. */
function managerWith(rows: object[]): EntityManager {
  const builder = {
    where: () => builder,
    andWhere: () => builder,
    getMany: () => Promise.resolve(rows),
  };
  return {
    createQueryBuilder: () => builder,
  } as unknown as EntityManager;
}

const CLOSURE = {
  id: 'rca-1',
  title:
    'Demo: Cutter knife breakage on the Underwater Pelletizer (fix not effective)',
  status: 'Closure Review',
  closureNote: null,
  residualRisk:
    'Breakage continues at the old rate; knives are inspected every shift',
  closureRequestedBy: 'user-1',
};

/**
 * UI review 41.8 (coordinator, 14 Nov): an RCA closure's inbox line read "Case Demo: Cutter knife breakage …", the
 * row's own title again, with the banned word "case" (GLOSSARY: investigation). The line now names who requested the
 * closure, never the title; the field reads "Investigation" on the approval page.
 */
describe('RCA closure changes (UI review 41.8)', () => {
  it('the inbox line names the requester, never the investigation title', async () => {
    const [source] = await loadRecordChanges(
      managerWith([CLOSURE]),
      'rca-closure',
      't',
      ['rca-1'],
    );
    const headline = headlineOf(changeSetOf(source), source.headlineKeys);
    expect(headline).toMatchObject({
      key: 'closureRequestedBy',
      label: 'Closure requested by',
    });
  });

  it('no requester recorded: no inbox line rather than the title again', async () => {
    const [source] = await loadRecordChanges(
      managerWith([{ ...CLOSURE, closureRequestedBy: null }]),
      'rca-closure',
      't',
      ['rca-1'],
    );
    expect(headlineOf(changeSetOf(source), source.headlineKeys)).toBeNull();
  });

  it('What changes names the field "Investigation", never "Case"', async () => {
    const [source] = await loadRecordChanges(
      managerWith([CLOSURE]),
      'rca-closure',
      't',
      ['rca-1'],
    );
    const labels = changeSetOf(source).fields.map((field) => field.label);
    expect(labels).toContain('Investigation');
    expect(labels.some((label) => /\bcase\b/i.test(label))).toBe(false);
  });

  it('a month close step keeps its first filled field as the line', async () => {
    const [source] = await loadRecordChanges(
      managerWith([
        { id: 'm-1', monthKey: '2026-10', state: 'quantities_closed' },
      ]),
      'month',
      't',
      ['m-1'],
    );
    expect(headlineOf(changeSetOf(source), source.headlineKeys)?.key).toBe(
      'monthKey',
    );
  });
});
