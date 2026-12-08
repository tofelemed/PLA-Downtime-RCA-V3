import { ThrottlerStorage } from '@nestjs/throttler';
import { RoutingThrottlerStorage } from './routing-throttler-storage';
import { SHARED_KEY_PREFIX } from './shared-rate-limit';

const record = (totalHits: number) => ({
  totalHits,
  timeToExpire: 60,
  isBlocked: false,
  timeToBlockExpire: 0,
});

function fakeStorage(totalHits: number): [ThrottlerStorage, jest.Mock] {
  const increment = jest.fn().mockResolvedValue(record(totalHits));
  return [{ increment }, increment];
}

describe('RoutingThrottlerStorage', () => {
  it('counts shared-route keys in the shared store and every other key in the process memory', async () => {
    const [memory, memoryHits] = fakeStorage(1);
    const [shared, sharedHits] = fakeStorage(2);
    const storage = new RoutingThrottlerStorage(memory, shared);

    await expect(
      storage.increment(
        `${SHARED_KEY_PREFIX}abc`,
        60_000,
        300,
        60_000,
        'default',
      ),
    ).resolves.toEqual(record(2));
    await expect(
      storage.increment('abc', 60_000, 150, 60_000, 'default'),
    ).resolves.toEqual(record(1));

    expect(sharedHits).toHaveBeenCalledWith(
      `${SHARED_KEY_PREFIX}abc`,
      60_000,
      300,
      60_000,
      'default',
    );
    expect(memoryHits).toHaveBeenCalledWith(
      'abc',
      60_000,
      150,
      60_000,
      'default',
    );
    expect(sharedHits).toHaveBeenCalledTimes(1);
    expect(memoryHits).toHaveBeenCalledTimes(1);
  });
});
