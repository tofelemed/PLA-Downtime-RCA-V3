import { DataSource } from 'typeorm';
import { QUEUE_WINDOW_DAYS } from '../close/reconciliation-queue.service';
import { addDays } from '../domain/calendar/wall-clock';
import { ShutdownCoordinator } from '../common/scheduling/shutdown-coordinator.service';
import { SlaEscalationJob } from './sla-escalation.job';
import { SlaEscalationNotifier } from './sla-escalation-notifier';

function setup() {
  const query = jest.fn(() => Promise.resolve([{ tenant_id: 't1' }]));
  const notify = jest.fn(() => Promise.resolve(2));
  const job = new SlaEscalationJob(
    { query } as unknown as DataSource,
    { notify } as unknown as SlaEscalationNotifier,
    { isShuttingDown: false } as unknown as ShutdownCoordinator,
  );
  return { job, query, notify };
}

describe('SlaEscalationJob.sweep', () => {
  it('prefilters plants two days beyond the queue window (a production day can be two days behind the UTC date west of UTC)', async () => {
    const { job, query, notify } = setup();
    const now = new Date('2026-11-22T00:30:00Z');
    expect(await job.sweep(now)).toBe(2);
    expect(query).toHaveBeenCalledWith(expect.any(String), [
      addDays('2026-11-22', -QUEUE_WINDOW_DAYS - 2),
    ]);
    expect(notify).toHaveBeenCalledWith('t1', now);
  });
});
