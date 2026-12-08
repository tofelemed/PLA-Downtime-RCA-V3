import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PostgresThrottlerStorage } from './postgres-throttler-storage';

const dataSourceAnswering = (query: jest.Mock) =>
  ({ query }) as unknown as DataSource;

describe('PostgresThrottlerStorage', () => {
  it('maps a database failure to 503 Service Unavailable, never a 500', async () => {
    const storage = new PostgresThrottlerStorage(
      dataSourceAnswering(
        jest.fn().mockRejectedValue(new Error('relation does not exist')),
      ),
    );
    await expect(
      storage.increment('shared:k', 60_000, 300, 60_000),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('answers the bucket state of the row', async () => {
    const storage = new PostgresThrottlerStorage(
      dataSourceAnswering(
        jest
          .fn()
          .mockResolvedValue([
            { hits: 5, expires_in: 40, blocked: true, blocked_for: 25 },
          ]),
      ),
    );
    await expect(
      storage.increment('shared:k', 60_000, 4, 30_000),
    ).resolves.toEqual({
      totalHits: 5,
      timeToExpire: 40,
      isBlocked: true,
      timeToBlockExpire: 25,
    });
  });
});
