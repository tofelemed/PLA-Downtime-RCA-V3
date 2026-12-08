import { Controller, ExecutionContext, Post } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  isSharedRateLimitRoute,
  perProcessLimit,
  SharedRateLimit,
} from './shared-rate-limit';

@Controller('probe')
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
  }) as unknown as ExecutionContext;

describe('shared rate limit routes (multi-process API, security review 8 Dec)', () => {
  const reflector = new Reflector();

  it('marks a route whose hits count in the one bucket shared by every API process', () => {
    expect(isSharedRateLimitRoute(reflector, contextOf('login'))).toBe(true);
    expect(isSharedRateLimitRoute(reflector, contextOf('other'))).toBe(false);
  });

  it('splits the configured limit over the API processes, never above it in total and never below 1', () => {
    expect(perProcessLimit(300, 1)).toBe(300);
    expect(perProcessLimit(300, 2)).toBe(150);
    expect(perProcessLimit(301, 2)).toBe(150);
    expect(perProcessLimit(300, 7)).toBe(42);
    expect(perProcessLimit(1, 2)).toBe(1);
  });
});
