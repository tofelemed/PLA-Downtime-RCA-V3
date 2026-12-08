import { ExecutionContext, Post } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerRequest, ThrottlerStorage } from '@nestjs/throttler';
import { resetAppConfigForTests } from '../../config/app-config';
import { SharedRateLimit } from './shared-rate-limit';
import { UserIpThrottlerGuard } from './user-ip-throttler.guard';

class ProbeController {
  @SharedRateLimit()
  @Post('login')
  login(): void {}

  @Post('other')
  other(): void {}
}

const contextOf = (handler: keyof ProbeController) =>
  ({
    getHandler: () =>
      Object.getOwnPropertyDescriptor(ProbeController.prototype, handler)
        ?.value as unknown,
    getClass: () => ProbeController,
    switchToHttp: () => ({
      getRequest: () => ({ headers: {}, ip: '10.0.0.7' }),
      getResponse: () => ({ header: jest.fn() }),
    }),
  }) as unknown as ExecutionContext;

/** Exposes the protected per-request step of the guard. */
class TestGuard extends UserIpThrottlerGuard {
  hit(props: ThrottlerRequest): Promise<boolean> {
    return this.handleRequest(props);
  }
}

describe('UserIpThrottlerGuard with several API processes (security review 8 Dec)', () => {
  const increment = jest.fn().mockResolvedValue({
    totalHits: 1,
    timeToExpire: 60,
    isBlocked: false,
    timeToBlockExpire: 0,
  });
  const storage: ThrottlerStorage = { increment };
  const throttler = { name: 'default', ttl: 60_000, limit: 300 };
  let guard: TestGuard;

  const props = (handler: keyof ProbeController): ThrottlerRequest => ({
    context: contextOf(handler),
    limit: 300,
    ttl: 60_000,
    blockDuration: 60_000,
    throttler,
    getTracker: () => Promise.resolve('ip:10.0.0.7'),
    generateKey: (_context, tracker, name) => `${name}-${tracker}`,
  });

  beforeEach(async () => {
    process.env.API_REPLICAS = '2';
    resetAppConfigForTests();
    increment.mockClear();
    guard = new TestGuard(
      { throttlers: [throttler] },
      storage,
      new Reflector(),
      new JwtService({ secret: 'test-secret' }),
    );
    await guard.onModuleInit();
  });
  afterEach(() => {
    delete process.env.API_REPLICAS;
    resetAppConfigForTests();
  });

  it('counts a @SharedRateLimit() route in the shared bucket with the full configured limit', async () => {
    await guard.hit(props('login'));
    expect(increment).toHaveBeenCalledWith(
      'shared:default-ip:10.0.0.7',
      60_000,
      300,
      60_000,
      'default',
    );
  });

  it('counts any other route in process memory with the limit split over API_REPLICAS', async () => {
    await guard.hit(props('other'));
    expect(increment).toHaveBeenCalledWith(
      'default-ip:10.0.0.7',
      60_000,
      150,
      60_000,
      'default',
    );
  });
});
