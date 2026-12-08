import { EntityManager } from 'typeorm';
import { InProcessEventBus } from '../../common/outbox/in-process-event-bus';
import { InboxService } from '../../common/outbox/inbox.service';
import { PublishedMessage } from '../../common/outbox/outbox-transport';
import { RcaApprovedTriggerService } from './rca-approved-trigger.service';
import { RcaTriggerConsumer } from './rca-trigger.consumer';
import { RcaTriggerService } from './rca-trigger.service';

/** Concern 1 ruling: a retracted event's open recommendations are withdrawn, once per delivery. */
describe('RcaTriggerConsumer retraction', () => {
  const manager = {} as EntityManager;
  const subscribe = jest.fn<void, [string, unknown]>();
  const runOnce = jest.fn(
    (_key: unknown, work: (m: EntityManager) => Promise<unknown>) =>
      work(manager),
  );
  const withdrawRetractedIn = jest.fn().mockResolvedValue(['ev-1']);
  const consumer = new RcaTriggerConsumer(
    { subscribe } as unknown as InProcessEventBus,
    { runOnce } as unknown as InboxService,
    { withdrawRetractedIn } as unknown as RcaTriggerService,
    {} as RcaApprovedTriggerService,
  );

  it('subscribes to EventRetracted', () => {
    consumer.onModuleInit();
    expect(subscribe.mock.calls.map(([type]) => type)).toContain(
      'EventRetracted',
    );
  });

  it('withdraws the open recommendations of the retracted event through the inbox', async () => {
    await consumer.onRetracted({
      id: 'msg-1',
      tenantId: 'plant-a',
      aggregateId: 'event-1',
      type: 'EventRetracted',
      payload: {},
    } as unknown as PublishedMessage);
    expect(runOnce.mock.calls[0][0]).toMatchObject({
      key: 'rca-trigger:msg-1',
      type: 'EventRetracted',
    });
    expect(withdrawRetractedIn).toHaveBeenCalledWith(manager, {
      tenantId: 'plant-a',
      eventId: 'event-1',
      now: expect.any(Date) as Date,
    });
  });
});
