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
    const v = gateVerdict([
      c('policy_signoff', 'needs_attention'),
      c('impact', 'missing'),
      c('events', 'missing'),
      c('calendar', 'ready'),
      c('margin', 'optional'),
      c('connection', 'not_checked'),
    ]);
    expect([v.passed, v.failing.map((x) => x.id)]).toEqual([
      false,
      ['policy_signoff'],
    ]);
  });

  it('the gate set holds the intake checks and P6 policy sign-off', () => {
    expect(GO_LIVE_CHECK_IDS).toEqual(
      expect.arrayContaining([
        'connection',
        'cadence',
        'message_types',
        'policy_signoff',
      ]),
    );
    expect(GO_LIVE_CHECK_IDS).not.toContain('events');
  });

  it('MQTT simplification (2026-12-12): no check that reads measurements or a removed screen gates go-live', () => {
    const removed = [
      'signals',
      'state_mapping',
      'authority',
      'state_coverage',
      'output_coverage',
      'code_mapping',
    ];
    for (const id of removed) expect(GO_LIVE_CHECK_IDS).not.toContain(id);
    expect(gateVerdict(removed.map((id) => c(id, 'missing'))).passed).toBe(
      true,
    );
  });
});
