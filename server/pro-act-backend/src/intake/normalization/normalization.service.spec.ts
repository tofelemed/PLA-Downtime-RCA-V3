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

/** NormalizationService.run with a registry holding only `handler`; backoff sleeps are skipped (fake timers). */
async function run(
  handler: NormalizationHandler,
): Promise<NormalizationResult> {
  const registry = new NormalizationHandlerRegistry();
  registry.register(handler);
  const service = new NormalizationService(
    null as never,
    registry,
    null as never,
    null as never,
  );
  const pending = service.run(INPUT);
  await jest.runAllTimersAsync();
  return pending;
}

/** I11: a transient failure is retried with backoff; anything else is quarantined at once. */
describe('NormalizationService.run', () => {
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

  it('waits backoffSeconds(attempt, 0.25, 4) between attempts', async () => {
    const flaky = handlerFailing([pgError('40P01'), pgError('40P01')]);
    const registry = new NormalizationHandlerRegistry();
    registry.register(flaky);
    const service = new NormalizationService(
      null as never,
      registry,
      null as never,
      null as never,
    );
    const pending = service.run(INPUT);
    await jest.advanceTimersByTimeAsync(249);
    expect(flaky.calls).toBe(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(flaky.calls).toBe(2);
    await jest.advanceTimersByTimeAsync(499);
    expect(flaky.calls).toBe(2);
    await jest.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toMatchObject({ status: 'applied' });
  });

  it('no handler is quarantined no_handler without an attempt', async () => {
    const service = new NormalizationService(
      null as never,
      new NormalizationHandlerRegistry(),
      null as never,
      null as never,
    );
    await expect(service.run(INPUT)).resolves.toMatchObject({
      status: 'quarantined',
      errorCode: 'no_handler',
    });
  });
});
