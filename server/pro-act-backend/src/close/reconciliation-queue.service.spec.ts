import { DataSource } from 'typeorm';
import { anonymousContext } from '../common/context/request-context';
import { RECONCILIATION_SLA_DEFAULT } from '../domain/close/sla-policy';
import { hdpeClockRows } from '../../test/support/plant-clock-rows';
import { ReconciliationQueueService } from './reconciliation-queue.service';
import { WorkflowPoliciesService } from './workflow-policies.service';

const USER = '00000000-0000-4000-8000-000000000002';

/** The queue statement and its parameters for a caller holding `roles` (the plant clock's own reads are answered). */
async function queueFor(
  roles: string[],
): Promise<{ sql: string; values: unknown[] }> {
  const calls: Array<{ sql: string; values: unknown[] }> = [];
  const dataSource = {
    manager: {
      query: (text: string) => Promise.resolve(hdpeClockRows(text) ?? []),
    },
    query: jest.fn((sql: string, values: unknown[]) => {
      calls.push({ sql, values });
      return Promise.resolve([]);
    }),
  } as unknown as DataSource;
  const policies = {
    sla: () => Promise.resolve({ policy: RECONCILIATION_SLA_DEFAULT }),
  } as unknown as WorkflowPoliciesService;
  const context = {
    ...anonymousContext('queue-task-spec'),
    userId: USER,
    tenantId: '00000000-0000-4000-8000-000000000001',
    roles,
  };
  await new ReconciliationQueueService(dataSource, policies).page(context, {
    limit: 10,
  });
  return calls[0];
}

/** The task CASE's branches, in order: "<condition> → <task>". */
function branchesOf(sql: string): string[] {
  const task = /SELECT s\.\*, ([\s\S]*?) AS "task" FROM s/.exec(sql)?.[1] ?? '';
  return [...task.matchAll(/WHEN ([\s\S]*?) THEN '(\w+)'/g)].map(
    ([, when, kind]) => `${when.replace(/\s+/g, ' ')} → ${kind}`,
  );
}

describe('My work › Periods: the task each role receives (owner 13 Dec 2026, P02 D11 follow-up)', () => {
  it('a pure period writer (production engineer) receives a stale submission as recompute, never review', async () => {
    const { sql } = await queueFor(['production_engineer']);
    expect(branchesOf(sql)).toEqual([
      `s."workflow" = 'stale' → recompute`,
      `s."workflow" IN ('none', 'draft') → prepare`,
    ]);
  });

  it('a reviewer reviews what someone else submitted; their own stale submission falls through to recompute', async () => {
    const { sql, values } = await queueFor(['manager_approver']);
    const branches = branchesOf(sql);
    const review = branches.findIndex((b) => b.endsWith('→ review'));
    const recompute = branches.findIndex((b) => b.endsWith('→ recompute'));
    expect(branches[review]).toMatch(
      /^s\."workflow" IN \('in_review', 'stale'\) AND s\."submitted_by" IS DISTINCT FROM \$(\d+)::uuid → review$/,
    );
    const userParam = Number(/\$(\d+)::uuid/.exec(branches[review])?.[1]);
    expect(values[userParam - 1]).toBe(USER);
    expect(recompute).toBe(review + 1);
    expect(branches.at(-1)).toBe(`s."workflow" IN ('none', 'draft') → prepare`);
  });

  it('escalations stay first for the roles they reach', async () => {
    const branches = branchesOf(
      (await queueFor(['production_accountant'])).sql,
    );
    expect(branches.slice(0, 2).map((b) => b.split(' → ')[1])).toEqual([
      'escalated',
      'escalated',
    ]);
    expect(branches.map((b) => b.split(' → ')[1])).toEqual([
      'escalated',
      'escalated',
      'review',
      'recompute',
      'prepare',
    ]);
  });

  it('an operator (no period role) receives no period at all', async () => {
    const { sql } = await queueFor(['operator']);
    expect(branchesOf(sql)).toEqual([]);
    expect(sql).toContain('SELECT s.*, NULL::text AS "task" FROM s');
    expect(sql).toContain('WHERE t."task" IS NOT NULL');
  });
});
