import { RcaStatus, transitionOf } from '../../domain/rca/case-workflow';
import { caseParticipantSql } from '../../rca-case/case-transition-rules';
import { transitionVerb } from '../../rca-case/rca-case-workflow.service';
import { InboxRow } from './approval-inbox-query';
import { outcomeOf } from './approval-outcome-item';
import {
  APPROVAL_DECISIONS,
  APPROVAL_OUTCOMES,
  monthStepSignedSql,
} from './approval-outcomes';
import {
  CASE_REOPENED,
  CLOSURE_APPROVED,
  CLOSURE_REQUESTED,
  CLOSURE_RETURNED,
} from './rca-closure-history';
import { WORKFLOW_APPROVALS } from './approval-workflows';

const closure = APPROVAL_OUTCOMES['rca-closure'];
const step = (kind: string) => {
  const found = WORKFLOW_APPROVALS.find((item) => item.kind === kind);
  if (!found) throw new Error(`no ${kind} step`);
  return found;
};
const row = (extra: Partial<InboxRow>): InboxRow => ({
  id: '00000000-0000-4000-8000-000000000003',
  title: 'Cutter knife breakage',
  summary: null,
  state: 'Monitoring',
  at: '2026-11-14T08:23:00.000000Z',
  unitId: null,
  unitName: 'unit200',
  authorId: null,
  authorName: null,
  requesterId: null,
  href: '/rca/x#rca-workflow',
  commandId: '00000000-0000-4000-8000-000000000003',
  version: null,
  rowVersion: 7,
  targetPeriodId: null,
  targetPlanId: null,
  targetRevision: null,
  targetMonthKey: null,
  targetEventId: null,
  targetProfileId: null,
  ...extra,
});

/**
 * UI review 42.5 (fix round 8): a returned RCA closure, a reopened month step and a returned plan version read
 * "No longer pending", a retired rule's reason was never stored, and the closure's self-decision flag kept a participant
 * list of its own. Each decided state reads as decided, with who, when and why.
 */
describe('decided states of page 42 (UI review 42.5)', () => {
  it('"reopened" is a decision word', () => {
    expect(APPROVAL_DECISIONS).toContain('reopened');
  });

  it('the closure history verbs are the ones the case workflow records', () => {
    const verb = (from: RcaStatus, to: RcaStatus) => {
      const transition = transitionOf(from, to);
      if (!transition) throw new Error(`no ${from} → ${to}`);
      return `rca_case.${transitionVerb(transition)}`;
    };
    expect(verb('Monitoring', 'Closure Review')).toBe(CLOSURE_REQUESTED);
    expect(verb('Closure Review', 'Closed')).toBe(CLOSURE_APPROVED);
    expect(verb('Closure Review', 'Monitoring')).toBe(CLOSURE_RETURNED);
    expect(verb('Closed', 'Analysis')).toBe(CASE_REOPENED);
  });

  it('RCA closure: a closed, returned or reopened closure is decided, read from the investigation history', () => {
    expect(closure.decided).toContain('r.closureApprovedAt IS NOT NULL');
    expect(closure.decided).toContain(`'${CLOSURE_RETURNED}'`);
    expect(closure.decided).toContain(`'${CASE_REOPENED}'`);
    expect(closure.decided).toContain('FROM audit_log al');
    expect(closure.decision).toMatch(/THEN 'closed'/);
    expect(closure.decision).toMatch(/THEN 'returned'/);
    expect(closure.decision).toMatch(/ELSE 'reopened'/);
    // the reason of a returned or reopened closure is the note the decider gave, kept with the history row
    expect(closure.reason).toContain('al.reason');
    expect(closure.at).toContain('al.at');
  });

  it('RCA closure: the self-decision flag is the shared participant rule on the decider, team members included', () => {
    expect(closure.selfDecided).toBe(
      caseParticipantSql('r', `(${closure.by})`),
    );
    expect(closure.selfDecided).toContain('strpos(r.teamMemberIds');
    expect(closure.selfDecided).toContain('r.investigatorIds ?');
  });

  it('RCA closure: who asked and when come from the history once the request columns are cleared', () => {
    const definition = step('rca-closure');
    expect(definition.author).toContain('COALESCE(r.closureRequestedBy, ');
    expect(definition.author).toContain(`'${CLOSURE_REQUESTED}'`);
    expect(definition.createdAt).toMatch(
      /^COALESCE\(r\.closureRequestedAt, \(SELECT al\.at FROM audit_log al .*\), r\.createdAt\)$/,
    );
  });

  it('month finance sign-off: a reopen of a signed-off month reads as reopened, with who reopened it and why', () => {
    const finance = APPROVAL_OUTCOMES['month-finance'];
    expect(finance.decided).toContain('r.financeSignedOffBy IS NOT NULL');
    expect(finance.decided).toContain("= 'reopen'");
    expect(finance.decided).toContain('FROM month_close_actions mca');
    expect(finance.decision).toMatch(/THEN 'signed_off' ELSE 'reopened'/);
    expect(finance.reason).toContain('mca.reason');
  });

  // owner D35: "Reopened" only on steps that had been signed; a step still pending at the reopen is not decided
  it.each([
    ['month-finance', 'sign_off_finance'],
    ['month-materiality', 'review_materiality'],
  ])(
    '%s: reopened only when the reopen undid its own sign-off (owner D35)',
    (kind, action) => {
      const outcome = APPROVAL_OUTCOMES[kind];
      const signed = monthStepSignedSql(action);
      expect(outcome.decided).toContain(`AND ${signed})`);
      expect(signed).toContain(
        `mca.action IN ('close_quantities', '${action}')`,
      );
      expect(signed).toMatch(
        new RegExp(
          `ORDER BY mca\\.created_at DESC, mca\\.id DESC LIMIT 1\\) = '${action}'$`,
        ),
      );
      // the old rules: every reopen (finance), or a materiality review that was only due
      expect(outcome.decided).not.toContain("mca.detail->'materiality'");
    },
  );

  it('month materiality review: reads "reviewed" when signed, else "reopened"', () => {
    const materiality = APPROVAL_OUTCOMES['month-materiality'];
    expect(materiality.decided).toContain("= 'reopen'");
    expect(materiality.decision).toMatch(/THEN 'reviewed' ELSE 'reopened'/);
  });

  it('month lock: a locked month is never reopened, so its read is unchanged', () => {
    expect(APPROVAL_OUTCOMES['month-lock'].decided).toBe(
      'r.lockedBy IS NOT NULL',
    );
  });

  it('plan: a returned version reads from the return the plan recorded, not from the header label', () => {
    const plan = APPROVAL_OUTCOMES.plan;
    expect(plan.decided).not.toContain("h.approvalStatus = 'Rejected'");
    expect(plan.decided).toContain('h.rejectionReason IS NOT NULL');
    expect(plan.decided).toContain('h.reviewedAt >= r.createdAt');
    expect(plan.reason).toContain('h.rejectionReason');
  });

  it('rule: a retired rule reads its stored retire reason; source status rules their retirement reason', () => {
    expect(APPROVAL_OUTCOMES.rule.reason).toContain(
      'WHEN r.retiredAt IS NOT NULL THEN r.retireReason',
    );
    expect(APPROVAL_OUTCOMES['source-status'].reason).toBe(
      'CASE WHEN r.approvedAt IS NULL THEN r.retirementReason END',
    );
  });

  it('reads a reopened decision as recorded: who, when and the reason', () => {
    expect(
      outcomeOf(
        row({
          outcomeDecision: 'reopened',
          outcomeBy: '00000000-0000-4000-8000-000000000007',
          outcomeByName: 'Jonas Weber',
          outcomeAt: '2026-11-15T09:10:00.000000Z',
          outcomeReason: 'Breakage came back on the next shift',
          outcomeSelf: false,
        }),
      ),
    ).toEqual({
      decision: 'reopened',
      decidedBy: '00000000-0000-4000-8000-000000000007',
      decidedByName: 'Jonas Weber',
      decidedAt: '2026-11-15T09:10:00.000000Z',
      reason: 'Breakage came back on the next shift',
      selfDecided: false,
    });
  });
});
