import { QueryRunner } from 'typeorm';
import { RcaClosureInboxIndex1794242400000 } from '../../database/migrations/1794242400000-RcaClosureInboxIndex';
import { RCA_STATUSES, TRANSITIONS } from '../../domain/rca/case-workflow';
import { WORKFLOW_APPROVALS } from './approval-workflows';

const closure = WORKFLOW_APPROVALS.find((item) => item.kind === 'rca-closure');
/** The status the workflow stores when closure is requested (Monitoring → Closure Review). */
const requested = TRANSITIONS.find((transition) =>
  transition.gates.includes('closure_request'),
)?.to;

/** Whether an equality predicate on `status` (any alias) holds for a row in `status`. */
function holds(predicate: string, status: string): boolean {
  const literal = /^(?:r\.)?status = '([^']*)'$/.exec(predicate)?.[1];
  return literal === status;
}

/** The statements a migration step sends, without a database. */
async function statementsOf(
  step: (runner: QueryRunner) => Promise<void>,
): Promise<string[]> {
  const sent: string[] = [];
  const runner = {
    query: (sql: string) => {
      sent.push(sql);
      return Promise.resolve();
    },
  };
  await step(runner as unknown as QueryRunner);
  return sent;
}

describe('RCA closure requests in the approval inbox', () => {
  it('a case in Closure Review is pending, in the status the workflow stores', () => {
    expect(requested).toBe('Closure Review');
    expect(closure?.pending).toBe("r.status = 'Closure Review'");
    expect(
      RCA_STATUSES.filter((status) => holds(closure?.pending ?? '', status)),
    ).toEqual(['Closure Review']);
    expect(holds(closure?.pending ?? '', 'closure_review')).toBe(false);
  });

  it('the partial index carries the inbox predicate; down restores the old one', async () => {
    const migration = new RcaClosureInboxIndex1794242400000();
    const up = await statementsOf((runner) => migration.up(runner));
    expect(up).toEqual([
      'DROP INDEX IF EXISTS "public"."IDX_approval_inbox_rcas"',
      `CREATE INDEX "IDX_approval_inbox_rcas" ON "rcas" (tenant_id, created_at, id) WHERE status = 'Closure Review'`,
    ]);
    expect(up[1].endsWith(closure?.pending.replace(/^r\./, '') ?? '?')).toBe(
      true,
    );
    const down = await statementsOf((runner) => migration.down(runner));
    expect(down[1]).toContain("WHERE status = 'closure_review'");
  });
});
