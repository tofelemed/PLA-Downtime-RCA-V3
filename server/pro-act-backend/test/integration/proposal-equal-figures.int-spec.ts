import { DismissEqualFigureProposals1795500200000 } from '../../src/database/migrations/1795500200000-DismissEqualFigureProposals';
import { FIGURES_UNCHANGED } from '../../src/reconciliation/proposal-dismissal';
import { A, B, HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { ReconciliationWorld } from './support/reconciliation-world';

interface ProposalBody {
  id: string;
  state: string;
  trigger: string;
}

/**
 * P5 review (P7 ruling, 5.5 T5.1) on real Postgres: shift B of A1 has a 1 h stop and is approved (every candidate
 * rejected, one manual line of the gap). Editing the stop's description afterwards gives the period a new input hash
 * with the same figures: no restatement proposal. A second stop changes the figures: a proposal opens, and the
 * approved period reads as changed since approval (`openProposalId`); moving that stop out of the shift restores the
 * approved figures and the open proposal is dismissed (figures unchanged). Test data only.
 */
describe('a change after approval raises a proposal only when the figures differ (P7 ruling)', () => {
  const env = new ReconciliationWorld();
  let stopId = '';
  let secondStop = '';

  const proposals = async () =>
    (
      (
        await env
          .get(`production-periods/${env.periodB1}/change-proposals`)
          .expect(200)
      ).body as { items: ProposalBody[] }
    ).items;
  const editDescription = async (description: string) => {
    const read = await env.get(`production-events/${stopId}`).expect(200);
    await env
      .patch(`production-events/${stopId}`, { description }, read.headers.etag)
      .expect(200);
  };

  beforeAll(async () => {
    await env.start();
    stopId = await env.lossEvent(env.world.unitA1, plus(B, HOUR), 1);
    await env.settle();
    const reason = await env.reasonCode('P7');
    const draft = await env.view(env.periodB1);
    const lines = env.rejectAllPlus(draft, draft.slices[0].gap ?? '0', reason);
    await env.saveLines(draft, lines, env.admin, env.periodB1).expect(200);
    await env
      .submit(await env.view(env.periodB1), env.admin, env.periodB1)
      .expect(200);
    await env
      .approve(await env.view(env.periodB1), env.approver, env.periodB1)
      .expect(200);
  });
  afterAll(() => env.stop());

  it('an edit that leaves the figures equal (new input hash only) opens no proposal', async () => {
    // the red run of this case (before the P7 fix) opened a proposal: the edit moves the input hash
    await editDescription('feed pump trip, confirmed by the shift log');
    await env.settle();
    expect(await proposals()).toEqual([]);
    const approved = await env.view(env.periodB1, env.admin, '?view=approved');
    expect(approved.openProposalId ?? null).toBeNull();
  });

  it('a change of the figures opens a proposal', async () => {
    secondStop = await env.lossEvent(env.world.unitA1, plus(B, 4 * HOUR), 0.5);
    await env.settle();
    const open = (await proposals()).filter((p) => p.state === 'open');
    expect(open).toHaveLength(1);
    const approved = await env.view(env.periodB1, env.admin, '?view=approved');
    expect(approved.openProposalId).toBe(open[0].id);
  });

  it('moving the second stop out of the shift restores the approved figures: the open proposal is dismissed', async () => {
    const read = await env.get(`production-events/${secondStop}`).expect(200);
    await env
      .patch(
        `production-events/${secondStop}`,
        { startTime: plus(A, HOUR), endTime: plus(A, 1.5 * HOUR) },
        read.headers.etag,
      )
      .expect(200);
    await env.settle();
    const [proposal] = await proposals();
    expect(proposal).toMatchObject({ state: 'dismissed' });
    const [row] = await env.rows<{ reason: string }>(
      `SELECT "resolution_reason" AS "reason" FROM "period_change_proposals" WHERE "id" = $1`,
      [proposal.id],
    );
    expect(row.reason).toBe(FIGURES_UNCHANGED);
  });

  it('the migration dismisses an open system proposal with the approved figures, and down re-opens it', async () => {
    const [proposal] = await proposals();
    // test data: the dismissed proposal re-opened with a preview equal to its approved figures
    await env.rows(
      `UPDATE "period_change_proposals"
          SET "state" = 'open', "resolved_at" = NULL, "resolution_reason" = NULL,
              "after" = "before" || '{"codingChanges": []}'::jsonb
        WHERE "id" = $1`,
      [proposal.id],
    );
    const migration = new DismissEqualFigureProposals1795500200000();
    const runner = env.harness.dataSource.createQueryRunner();
    const stateOf = async () =>
      (
        await env.rows<{ state: string }>(
          `SELECT "state" FROM "period_change_proposals" WHERE "id" = $1`,
          [proposal.id],
        )
      )[0].state;
    try {
      await migration.up(runner);
      expect(await stateOf()).toBe('dismissed');
      await migration.down(runner);
      expect(await stateOf()).toBe('open');
      await migration.up(runner);
      expect(await stateOf()).toBe('dismissed');
    } finally {
      await runner.release();
    }
  });
});
