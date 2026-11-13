import { approvalColumns } from './plan-approval-columns';

const AT = new Date('2026-11-14T08:00:00Z');

describe('approvalColumns — the approval reason kept apart (owner D21, page 34 Ask 34.1)', () => {
  it('stores the approver reason in its own column and never touches the change reason', () => {
    const columns = approvalColumns({
      actorId: 'reza',
      supersededId: 'version-1',
      reason: '  Reviewed with the planning rate  ',
      at: AT,
    });
    expect(columns).toEqual({
      approvalState: 'approved',
      approvedBy: 'reza',
      approvedAt: AT,
      supersedesVersionId: 'version-1',
      approvalReason: 'Reviewed with the planning rate',
      updatedBy: 'reza',
    });
    expect(columns).not.toHaveProperty('changeReason');
  });

  it('stores no approval reason when none or only blanks are given', () => {
    for (const reason of [null, '', '   ']) {
      expect(
        approvalColumns({ actorId: 'reza', supersededId: null, reason, at: AT })
          .approvalReason,
      ).toBeNull();
    }
  });
});
