import { DataSource, EntityManager } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import {
  ActionBaseline,
  BaselineCorrection,
} from '../domain/rca/rca-verification';
import { RcaAction, StoredPostAction } from '../rca/entities/rca-action.entity';
import { toActionView } from './rca-action.view';
import { RcaActionsService } from './rca-actions.service';
import { RcaBaselineCorrectionsService } from './rca-baseline-corrections.service';

const context = (userId: string): RequestContext => ({
  userId,
  tenantId: 'plant',
  organizationId: null,
  legacyRole: 'TenantAdmin',
  roles: ['manager_approver'],
  scopes: [],
  isSuperAdmin: false,
  correlationId: 'test',
});

const APPROVED_FOUR: BaselineCorrection = {
  value: '4',
  reason: 'one of the six stops was recorded twice',
  status: 'approved',
  proposedBy: 'farid',
  proposedAt: '2026-11-10T08:00:00.000Z',
  decidedBy: 'reza',
  decidedAt: '2026-11-10T09:00:00.000Z',
  note: null,
};

/** A verdict and realized difference already worked out from the approved 4. */
const EVALUATED = {
  evaluatedAt: '2026-11-11T00:00:00.000Z',
} as StoredPostAction;

const actionWith = (baseline: ActionBaseline): RcaAction =>
  Object.assign(new RcaAction(), {
    id: 'action-1',
    rcaId: 'case-1',
    tenantId: 'plant',
    title: 'Realign coupling',
    status: 'open',
    rowVersion: 7,
    createdAt: new Date('2026-11-01T00:00:00.000Z'),
    baseline,
    postAction: EVALUATED,
  });

const BASELINE: ActionBaseline = {
  metric: 'recurrences',
  windowDays: 30,
  value: '6',
  declared: false,
  window: {
    from: '2026-10-01T00:00:00.000Z',
    to: '2026-10-31T00:00:00.000Z',
    incidents: 6,
    downtimeSeconds: '7200',
    exposureSeconds: '2160000',
  },
  correction: APPROVED_FOUR,
  approvedCorrection: APPROVED_FOUR,
};

/** The service over a fake transaction: the locked action is `action`, saves return it, audits are swallowed. */
function serviceFor(action: RcaAction): RcaBaselineCorrectionsService {
  const manager = {
    getRepository: () => ({ save: (row: RcaAction) => Promise.resolve(row) }),
    insert: () => Promise.resolve(undefined),
  } as unknown as EntityManager;
  const dataSource = {
    transaction: (work: (m: EntityManager) => Promise<unknown>) =>
      work(manager),
  } as unknown as DataSource;
  const actions = {
    lockAction: () => Promise.resolve({ action, rca: {} }),
    view: (_m: EntityManager, saved: RcaAction) =>
      Promise.resolve(toActionView(saved)),
  } as unknown as RcaActionsService;
  return new RcaBaselineCorrectionsService(dataSource, actions);
}

const target = { id: 'action-1', expectedRowVersion: 7 };

describe('RcaBaselineCorrectionsService: an approved correction stays in force until replaced (owner, 14 Nov 2026)', () => {
  it('proposing keeps the approved 4 in force and the results worked out from it', async () => {
    const action = actionWith(BASELINE);
    const view = await serviceFor(action).propose(context('leila'), target, {
      value: '3',
      reason: 'a third stop was a planned test',
    });
    expect(view.baseline?.correction).toMatchObject({
      value: '3',
      status: 'pending',
      proposedBy: 'leila',
    });
    expect(view.baseline?.approvedCorrection).toEqual(APPROVED_FOUR);
    expect(view.postAction).toBe(EVALUATED);
    expect(view.verificationStatus).toBe('evaluated');
  });

  it('approving the new correction replaces the approved one and clears the results for a new evaluation', async () => {
    const action = actionWith(BASELINE);
    const service = serviceFor(action);
    await service.propose(context('leila'), target, {
      value: '3',
      reason: 'a third stop was a planned test',
    });
    const view = await service.decide(context('reza'), target, {
      approve: true,
    });
    expect(view.baseline?.approvedCorrection).toMatchObject({
      value: '3',
      status: 'approved',
      decidedBy: 'reza',
    });
    expect(view.baseline?.correction).toEqual(
      view.baseline?.approvedCorrection,
    );
    expect(view.postAction).toBeNull();
  });

  it('rejecting the new correction leaves the approved 4 in force and keeps the results', async () => {
    const action = actionWith(BASELINE);
    const service = serviceFor(action);
    await service.propose(context('leila'), target, {
      value: '3',
      reason: 'a third stop was a planned test',
    });
    const view = await service.decide(context('reza'), target, {
      approve: false,
      note: 'the third stop was a trip',
    });
    expect(view.baseline?.correction).toMatchObject({
      value: '3',
      status: 'rejected',
    });
    expect(view.baseline?.approvedCorrection).toEqual(APPROVED_FOUR);
    expect(view.postAction).toBe(EVALUATED);
  });

  it('the view says when the approved correction in force was decided by its proposer', async () => {
    const selfApproved = { ...APPROVED_FOUR, decidedBy: 'farid' };
    const action = actionWith({
      ...BASELINE,
      correction: selfApproved,
      approvedCorrection: selfApproved,
    });
    const view = await serviceFor(action).propose(context('leila'), target, {
      value: '3',
      reason: 'a third stop was a planned test',
    });
    expect(view.approvedCorrectionSelfDecided).toBe(true);
    expect(view.baselineCorrectionSelfDecided).toBe(false);
  });
});
