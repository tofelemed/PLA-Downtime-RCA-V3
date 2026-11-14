import { DataSource } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { RcaActionV2ListQueryDto } from '../v2/rca/rca-actions-v2.dto';
import { actionEffectivenessPendingSql } from './action-effectiveness';
import { actionQueueConditions } from './rca-action-queue';
import { RcaCaseCommandsService } from './rca-case-commands.service';
import { RcaCasesService } from './rca-cases.service';
import { RcaScope } from './rca-scope';

const tenantId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const userId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const scope: RcaScope = { tenantId, units: null, userId };
const query = (overrides: Partial<RcaActionV2ListQueryDto>) =>
  Object.assign(new RcaActionV2ListQueryDto(), overrides);

/**
 * Owner D22 (14 Nov 2026, page 39 Ask 4): "Effectiveness pending" on the Dashboard opens a list. The actions list
 * filters `effectiveness=pending` with the one condition the summary counts, so the list holds exactly the counted rows.
 */
describe('actions waiting for their effectiveness result (owner D22, page 39 Ask 4)', () => {
  it('is a baseline set, no post-action result, a verification window end, not cancelled', () => {
    expect(actionEffectivenessPendingSql('a')).toBe(
      `(a."baseline" IS NOT NULL AND a."post_action" IS NULL AND a."verification_window_end" IS NOT NULL AND a."status"::text <> 'cancelled')`,
    );
  });

  it('filters the cross-case action list by that condition', () => {
    expect(
      actionQueueConditions(query({ effectiveness: 'pending' }), scope),
    ).toEqual([{ sql: actionEffectivenessPendingSql('a'), params: {} }]);
  });

  it('adds no effectiveness filter without the parameter', () => {
    expect(actionQueueConditions(query({}), scope)).toEqual([]);
  });

  it('counts the summary’s Effectiveness pending with the same condition', async () => {
    const sql: string[] = [];
    const dataSource = {
      query: jest.fn((text: string) => {
        sql.push(text);
        return Promise.resolve(
          text.includes('rca_actions') ? [{ overdue: 0, pending: 1 }] : [],
        );
      }),
    } as unknown as DataSource;
    const service = new RcaCaseCommandsService(
      dataSource,
      {} as RcaCasesService,
    );
    const context = {
      tenantId,
      userId,
      isSuperAdmin: true,
      roles: [],
      scopes: [],
    } as unknown as RequestContext;
    const summary = await service.summary(context);
    expect(summary.effectivenessPending).toBe(1);
    const counts = sql.find((text) => text.includes('rca_actions')) ?? '';
    expect(counts).toContain(
      `FILTER (WHERE ${actionEffectivenessPendingSql('a')})`,
    );
  });
});
