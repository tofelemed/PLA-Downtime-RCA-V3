import { WORKFLOW_APPROVALS } from './approval-workflows';

const hrefOf = (kind: string) =>
  WORKFLOW_APPROVALS.find((item) => item.kind === kind)?.href;

describe('loss accounting approvals link their record (page 62 Ask 62.2, owner D24)', () => {
  it('opens the Loss accounting card of Plant settings, not the approval page itself', () => {
    expect(hrefOf('loss-accounting')).toBe(
      "'/setup/loss-accounting#loss-accounting'",
    );
    expect(hrefOf('loss-accounting')).not.toContain('/approvals/');
  });
});
