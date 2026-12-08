import {
  anonymousContext,
  RequestContext,
} from '../../common/context/request-context';
import { VERSION_APPROVALS } from './approval-catalog';
import { InboxRow } from './approval-inbox-query';
import { outcomeOf, toDecidedItem } from './approval-outcome-item';
import { APPROVAL_DECISIONS, APPROVAL_OUTCOMES } from './approval-outcomes';
import { WORKFLOW_APPROVALS } from './approval-workflows';

const userId = '00000000-0000-4000-8000-000000000002';
const context: RequestContext = {
  ...anonymousContext('outcomes'),
  tenantId: '00000000-0000-4000-8000-000000000001',
  userId,
};
const DEFINITIONS = [...VERSION_APPROVALS, ...WORKFLOW_APPROVALS];
const row = (extra: Partial<InboxRow> = {}): InboxRow => ({
  id: '00000000-0000-4000-8000-000000000003',
  title: 'alternate route',
  summary: 'To unit x',
  state: 'approved',
  at: '2026-11-12T07:54:00.000000Z',
  unitId: null,
  unitName: 'unit100',
  authorId: userId,
  authorName: 'Charlotte Evans',
  requesterId: userId,
  href: '/master-data/plant-flow#flow-route-x',
  commandId: '00000000-0000-4000-8000-000000000003',
  version: 1,
  rowVersion: 4,
  targetPeriodId: null,
  targetPlanId: null,
  targetRevision: null,
  targetMonthKey: null,
  targetEventId: null,
  targetProfileId: null,
  outcomeDecision: 'approved',
  outcomeBy: '00000000-0000-4000-8000-000000000007',
  outcomeByName: 'Jonas Weber',
  outcomeAt: '2026-11-13T07:12:00.000000Z',
  outcomeReason: '  ',
  outcomeSelf: false,
  ...extra,
});
/** The words a decision expression answers: after THEN / ELSE, or the whole expression. */
const decisionWords = (sql: string) => [
  ...[...sql.matchAll(/(?:THEN|ELSE)\s+'([a-z_]+)'/g)].map((match) => match[1]),
  ...[...sql.matchAll(/^'([a-z_]+)'$/g)].map((match) => match[1]),
];

describe('decided-record outcomes (page 42 Ask 42.1, owner D22)', () => {
  it('every one of the 34 inbox workflows says how its decision is recorded (seven plant rules, D-P6-1; PLA cadence, P4 4.2a; plant total setting, P5 I7; USD only: no fx-rate; no source status rules, P8 8.1b)', () => {
    expect(DEFINITIONS).toHaveLength(34);
    const kinds = DEFINITIONS.map((definition) => definition.kind);
    expect(kinds).not.toContain('fx-rate');
    expect(kinds).not.toContain('source-status');
    for (const definition of DEFINITIONS) {
      const outcome = APPROVAL_OUTCOMES[definition.kind];
      expect(outcome).toBeDefined();
      expect(outcome.decided).not.toBe(definition.pending);
    }
  });

  it('decides only with the known decision words', () => {
    const known: readonly string[] = APPROVAL_DECISIONS;
    for (const [kind, outcome] of Object.entries(APPROVAL_OUTCOMES)) {
      const words = decisionWords(outcome.decision);
      expect([
        kind,
        words.length > 0 || outcome.decision.includes('r.state::text'),
      ]).toEqual([kind, true]);
      for (const word of words)
        expect([kind, word, known.includes(word)]).toEqual([kind, word, true]);
    }
    // the kinds whose decision is the stored state name it in the same words
    for (const word of ['accepted', 'dismissed', 'merged', 'undone', 'expired'])
      expect(known).toContain(word);
  });

  it('reads the decision as recorded: decider, time, a blank reason as none, the self-decision flag', () => {
    expect(outcomeOf(row())).toEqual({
      decision: 'approved',
      decidedBy: '00000000-0000-4000-8000-000000000007',
      decidedByName: 'Jonas Weber',
      decidedAt: '2026-11-13T07:12:00.000000Z',
      reason: null,
      selfDecided: false,
    });
    expect(
      outcomeOf(
        row({ outcomeReason: ' Lab certificate missing ', outcomeSelf: true }),
      ),
    ).toMatchObject({
      reason: 'Lab certificate missing',
      selfDecided: true,
    });
  });

  it('a decided record offers no decision to anyone, its own requester included', () => {
    const definition = VERSION_APPROVALS.find(
      (item) => item.kind === 'flow-route',
    )!;
    const item = toDecidedItem(context, definition, row());
    expect(item.actions).toEqual([]);
    expect(item.canDecide).toBe(false);
    expect(item.decisionBlockedReason).toBeNull();
    expect(item.outcome?.decision).toBe('approved');
    expect(item).toMatchObject({
      kind: 'flow-route',
      title: 'alternate route',
      unitName: 'unit100',
    });
  });

  it('separation of duties stays visible: a self-decision is flagged where the workflow records it', () => {
    expect(APPROVAL_OUTCOMES.profile.selfDecided).toContain(
      'r.approvedBy = r.createdBy',
    );
    expect(APPROVAL_OUTCOMES.adjustment.selfDecided).toBe(
      'r.superAdminOverride',
    );
    expect(APPROVAL_OUTCOMES['finance-posting'].selfDecided).toContain(
      'proposedBy',
    );
    expect(APPROVAL_OUTCOMES['month-lock'].selfDecided).toBeUndefined();
    expect(APPROVAL_OUTCOMES['stop-merge'].selfDecided).toBeUndefined();
  });
});
