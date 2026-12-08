import { gateVerdict, GO_LIVE_CHECK_IDS } from './go-live-gate';
import { ReadinessCheckView, ReadinessStatus } from './readiness-v2.view';

const c = (id: string, status: ReadinessStatus): ReadinessCheckView => ({
  id,
  stepId: id,
  label: id,
  status,
  detail: '',
  coverage: null,
});

describe('go-live gate (7.8, R9, N18)', () => {
  it('missing and needs_attention gate checks fail; optional, not_checked and evidence checks never do (N18)', () => {
    const v = gateVerdict(
      [
        c('policy_signoff', 'needs_attention'),
        c('impact', 'missing'),
        c('events', 'missing'),
        c('calendar', 'ready'),
        c('signals', 'missing'),
        c('margin', 'optional'),
        c('authority', 'not_checked'),
      ],
      'declared',
    );
    expect([v.passed, v.failing.map((x) => x.id)]).toEqual([
      false,
      ['policy_signoff'],
    ]);
  });

  it('signals and state mapping count on computed units only', () => {
    const checks = [
      c('signals', 'missing'),
      c('state_mapping', 'needs_attention'),
    ];
    expect(gateVerdict(checks, 'declared').passed).toBe(true);
    expect(gateVerdict(checks, 'computed').failing.map((x) => x.id)).toEqual([
      'signals',
      'state_mapping',
    ]);
  });

  it('the gate set holds the three intake checks and P6 policy sign-off', () => {
    expect(GO_LIVE_CHECK_IDS).toEqual(
      expect.arrayContaining([
        'cadence',
        'message_types',
        'code_mapping',
        'policy_signoff',
      ]),
    );
    expect(GO_LIVE_CHECK_IDS).not.toContain('events');
  });
});
