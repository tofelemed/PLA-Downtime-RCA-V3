import { RCA_POLICY_DEFAULT } from './rca-policy';
import {
  decideTrigger,
  evaluateTriggers,
  TriggerCandidate,
  TriggerContext,
  TriggerEvent,
} from './rca-triggers';
import {
  isWithdrawn,
  retractedOpen,
  staleProvisional,
  WITHDRAWN_BY,
  withdrawnDetail,
} from './trigger-withdrawal';

/**
 * Demo-days concern 1: a back-dated stop delivered open fired the 2 h duration trigger provisionally
 * ("40 d 22 h"); the next revision closed it at 35 min. Re-evaluating the closed stop yields no
 * candidate, so its open provisional recommendation is withdrawn; if a later revision meets the policy
 * again, the withdrawn evaluation is reopened under the same key.
 */
const NOW = new Date('2026-12-08T10:00:00Z');
const START = new Date('2026-10-28T11:00:00Z');

const stop = (end: Date | null): TriggerEvent => ({
  eventId: 'e1',
  occurrenceId: 'occ-1',
  unitId: 'u1',
  assetId: 'DRY1',
  physicalType: 'downtime',
  scheduleClass: 'unplanned',
  physicalState: end ? 'closed' : 'open',
  eventType: 'ProductionLoss',
  failureMode: null,
  start: START,
  end,
  facts: { physicalType: 'downtime' },
});

const context: TriggerContext = {
  now: NOW,
  policy: { ...RCA_POLICY_DEFAULT, durationThresholdSeconds: 7_200 },
  policyRef: { id: 'p1', version: 2 },
  rules: [],
  recentFailures: 1,
};

const durationKey = 'policy:p1@2:duration:occ-1';

const stored = (over: Record<string, unknown> = {}) => ({
  id: 'ev-1',
  idempotencyKey: durationKey,
  provisional: true,
  outcome: 'recommended' as const,
  state: 'open',
  firedOn: 'threshold_crossed_open',
  detail: { seconds: 3_538_800 },
  ...over,
});

describe('RCA trigger re-evaluation withdraws stale provisional firings', () => {
  it('the open back-dated stop fires provisionally; closed at 35 min it fires nothing', () => {
    const open = evaluateTriggers(stop(null), context);
    expect(open.map((c) => [c.idempotencyKey, c.provisional])).toEqual([
      [durationKey, true],
    ]);
    const closed = evaluateTriggers(
      stop(new Date(START.getTime() + 35 * 60_000)),
      context,
    );
    expect(closed).toEqual([]);
  });

  it('an open provisional recommendation whose key no longer fires is stale', () => {
    expect(staleProvisional([stored()], [])).toEqual(['ev-1']);
  });

  it('a key that still fires, a confirmed, accepted, dismissed or case firing is never withdrawn', () => {
    const candidate = { idempotencyKey: durationKey } as TriggerCandidate;
    expect(staleProvisional([stored()], [candidate])).toEqual([]);
    expect(
      staleProvisional(
        [
          stored({ id: 'a', provisional: false }),
          stored({ id: 'b', state: 'accepted', outcome: 'case_created' }),
          stored({ id: 'c', state: 'dismissed' }),
          stored({ id: 'd', outcome: 'linked_to_case', state: 'accepted' }),
          stored({ id: 'e', firedOn: 'approved' }),
        ],
        [],
      ),
    ).toEqual([]);
  });

  it('a withdrawal is a system dismissal with its reason; a person’s dismissal is not a withdrawal', () => {
    const detail = withdrawnDetail({ seconds: 3_538_800 });
    expect(detail).toMatchObject({
      seconds: 3_538_800,
      dismissedBy: WITHDRAWN_BY,
    });
    expect(typeof detail.dismissReason).toBe('string');
    expect(isWithdrawn({ state: 'dismissed', detail })).toBe(true);
    expect(
      isWithdrawn({ state: 'dismissed', detail: { dismissReason: 'known' } }),
    ).toBe(false);
    expect(isWithdrawn({ state: 'open', detail })).toBe(false);
  });

  it('a withdrawn evaluation that fires again is reopened; a person’s dismissal is only confirmed', () => {
    const candidate = evaluateTriggers(
      stop(new Date(START.getTime() + 3 * 3_600_000)),
      context,
    )[0];
    const withdrawn = stored({
      state: 'dismissed',
      detail: withdrawnDetail({}),
    });
    expect(decideTrigger(candidate, context.policy, withdrawn)).toEqual({
      action: 'reopen',
      outcome: 'recommended',
    });
    expect(
      decideTrigger(candidate, context.policy, {
        ...withdrawn,
        detail: { dismissReason: 'known cause' },
      }),
    ).toEqual({ action: 'confirm', outcome: 'suppressed_duplicate' });
  });

  it('a retraction withdraws every open recommendation of the event, provisional or confirmed', () => {
    expect(
      retractedOpen([
        stored({ id: 'p' }),
        stored({ id: 'c', provisional: false, firedOn: 'closed' }),
        stored({ id: 'a', state: 'accepted', outcome: 'case_created' }),
        stored({ id: 'l', state: 'accepted', outcome: 'linked_to_case' }),
        stored({ id: 'd', state: 'dismissed' }),
      ]),
    ).toEqual(['p', 'c']);
  });

  it('a retraction withdrawal carries its own mark and reason', () => {
    const detail = withdrawnDetail({ seconds: 1 }, 'retraction');
    expect(detail).toMatchObject({
      seconds: 1,
      dismissedBy: 'event-retraction',
      dismissReason: 'withdrawn: the event was retracted',
    });
    expect(isWithdrawn({ state: 'dismissed', detail })).toBe(true);
  });

  it('final review b: a retraction withdrawal is final — a later firing never reopens it', () => {
    const candidate = evaluateTriggers(
      stop(new Date(START.getTime() + 3 * 3_600_000)),
      context,
    )[0];
    const retracted = stored({
      state: 'dismissed',
      detail: withdrawnDetail({}, 'retraction'),
    });
    expect(decideTrigger(candidate, context.policy, retracted).action).not.toBe(
      'reopen',
    );
  });

  it('final review M2: a reopened firing follows the case policy — link to the open case, or create', () => {
    const base = evaluateTriggers(
      stop(new Date(START.getTime() + 3 * 3_600_000)),
      context,
    )[0];
    const withdrawn = stored({
      state: 'dismissed',
      detail: withdrawnDetail({}),
    });
    expect(
      decideTrigger(
        { ...base, linkToCaseId: 'rca-1' },
        context.policy,
        withdrawn,
      ),
    ).toEqual({ action: 'reopen', outcome: 'linked_to_case' });
    expect(
      decideTrigger(
        base,
        { ...context.policy, autoCreate: 'create' },
        withdrawn,
      ),
    ).toEqual({ action: 'reopen', outcome: 'case_created' });
    expect(
      decideTrigger(
        { ...base, recommendOnly: true },
        { ...context.policy, autoCreate: 'create' },
        withdrawn,
      ),
    ).toEqual({ action: 'reopen', outcome: 'recommended' });
  });
});
