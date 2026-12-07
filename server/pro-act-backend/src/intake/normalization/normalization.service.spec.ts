import { CanonicalEnvelope } from '../envelope/canonical-envelope';
import { RawObservation } from '../entities/raw-observation.entity';
import {
  NormalizationHandler,
  NormalizationHandlerRegistry,
  NormalizationInput,
  NormalizationResult,
} from './normalization-handler';
import { NormalizationService } from './normalization.service';

const pgError = (code: string): Error =>
  Object.assign(new Error(`pg ${code}`), { code });

const APPLIED: NormalizationResult = {
  status: 'applied',
  outcome: 'created',
  canonicalEventId: 'e1',
};

/** A handler that throws `failures` in order, then applies. */
function handlerFailing(failures: Error[]): NormalizationHandler & {
  calls: number;
} {
  const queue = [...failures];
  const handler = {
    name: 'flaky',
    calls: 0,
    supports: () => true,
    handle: (): Promise<NormalizationResult> => {
      handler.calls += 1;
      const next = queue.shift();
      return next === undefined
        ? Promise.resolve(APPLIED)
        : Promise.reject(next);
    },
  };
  return handler;
}

const INPUT: NormalizationInput = {
  raw: { id: 'raw-1' } as RawObservation,
  envelope: {
    sourceType: 'mqtt',
    kind: 'interval_event',
  } as CanonicalEnvelope,
  canonicalEventId: null,
};

const TICKET = {
  key: 'normalization:1',
  tenantId: 't1',
  connectionId: 'c1',
  sourceObjectId: 'o1',
  rawId: 'raw-1',
  receivedAt: '2026-11-03T12:00:00.000Z',
} as never;

/**
 * NormalizationService with a registry holding only `handler`, an inbox whose transaction is tracked (`open`),
 * and the raw-row load and result write stubbed. Backoff sleeps run on fake timers.
 */
function serviceWith(handler: NormalizationHandler | null): {
  service: NormalizationService;
  inbox: { open: number; claims: number };
} {
  const registry = new NormalizationHandlerRegistry();
  if (handler) registry.register(handler);
  const inbox = { open: 0, claims: 0 };
  const runOnce = async (
    _delivery: unknown,
    work: () => Promise<NormalizationResult>,
  ): Promise<{ status: 'processed'; result: NormalizationResult }> => {
    inbox.open += 1;
    inbox.claims += 1;
    try {
      return { status: 'processed', result: await work() };
    } finally {
      inbox.open -= 1;
    }
  };
  const service = new NormalizationService(
    null as never,
    registry,
    { runOnce } as never,
    null as never,
  );
  Object.assign(service as object, {
    loadInput: jest.fn().mockResolvedValue({ ...INPUT, latestRawId: null }),
    record: jest.fn().mockResolvedValue(undefined),
  });
  return { service, inbox };
}

async function run(
  handler: NormalizationHandler,
): Promise<NormalizationResult> {
  const { service } = serviceWith(handler);
  const pending = service.normalize(TICKET);
  await jest.runAllTimersAsync();
  const outcome = await pending;
  if (outcome.status !== 'processed') throw new Error('duplicate');
  return outcome.result;
}

/** I11: a transient failure is retried with backoff; anything else is quarantined at once. */
describe('NormalizationService.normalize', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('retries a deadlock twice and applies; quarantines after three transient failures', async () => {
    const flaky = handlerFailing([pgError('40P01'), pgError('40P01')]);
    expect(await run(flaky)).toMatchObject({ status: 'applied' });
    expect(flaky.calls).toBe(3);
    expect(
      await run(
        handlerFailing([pgError('40001'), pgError('40001'), pgError('40001')]),
      ),
    ).toMatchObject({
      status: 'quarantined',
      errorCode: 'processing_failed',
      detail: { attempts: 3, transient: true },
    });
    expect(await run(handlerFailing([new Error('bad mapping')]))).toMatchObject(
      { status: 'quarantined', detail: { attempts: 1 } },
    );
  });

  it('a non-transient failure is not retried and not marked transient', async () => {
    const broken = handlerFailing([new Error('bad mapping'), new Error('x')]);
    const result = await run(broken);
    expect(broken.calls).toBe(1);
    expect(result).toMatchObject({
      status: 'quarantined',
      outcome: 'failed',
      detail: { reason: 'bad mapping', handler: 'flaky', attempts: 1 },
    });
    expect(
      (result as { detail: Record<string, unknown> }).detail.transient,
    ).toBeUndefined();
  });

  it('a transient failure followed by a defect stops at the defect', async () => {
    const mixed = handlerFailing([pgError('40P01'), new Error('bad mapping')]);
    expect(await run(mixed)).toMatchObject({
      status: 'quarantined',
      detail: { reason: 'bad mapping', attempts: 2 },
    });
    expect(mixed.calls).toBe(2);
  });

  it('waits backoffSeconds(attempt, 0.25, 4) between attempts, outside the inbox transaction', async () => {
    const flaky = handlerFailing([pgError('40P01'), pgError('40P01')]);
    const { service, inbox } = serviceWith(flaky);
    const pending = service.normalize(TICKET);
    await jest.advanceTimersByTimeAsync(249);
    expect(flaky.calls).toBe(1);
    expect(inbox.open).toBe(0);
    await jest.advanceTimersByTimeAsync(1);
    expect(flaky.calls).toBe(2);
    await jest.advanceTimersByTimeAsync(499);
    expect(flaky.calls).toBe(2);
    expect(inbox.open).toBe(0);
    await jest.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toMatchObject({
      status: 'processed',
      result: { status: 'applied' },
    });
    expect(inbox.claims).toBe(3);
  });

  it('a duplicate delivery is not retried', async () => {
    const registry = new NormalizationHandlerRegistry();
    const runOnce = jest.fn().mockResolvedValue({ status: 'duplicate' });
    const service = new NormalizationService(
      null as never,
      registry,
      { runOnce } as never,
      null as never,
    );
    await expect(service.normalize(TICKET)).resolves.toEqual({
      status: 'duplicate',
    });
    expect(runOnce).toHaveBeenCalledTimes(1);
  });

  it('no handler is quarantined no_handler without an attempt', async () => {
    const { service } = serviceWith(null);
    await expect(service.run(INPUT)).resolves.toMatchObject({
      status: 'quarantined',
      errorCode: 'no_handler',
    });
  });
});
