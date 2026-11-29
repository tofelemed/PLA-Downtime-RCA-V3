import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { resetAppConfigForTests } from '../../config/app-config';
import { isPublicRoute, Public, PublicIf } from './public.decorator';

jest.mock('dotenv');

const FLAG = 'AUTH_ALLOW_PUBLIC_REGISTRATION';

/** Sets (or, with undefined, removes) the flag and reloads the configuration. */
function setFlag(value: string | undefined): void {
  if (value === undefined) delete process.env[FLAG];
  else process.env[FLAG] = value;
  resetAppConfigForTests();
}

class Controller {
  @Public()
  open(): void {}

  @PublicIf(FLAG)
  conditional(): void {}

  closed(): void {}
}

function contextFor(
  handler: keyof Controller,
  authorization?: string,
): ExecutionContext {
  return {
    getHandler: (): unknown =>
      Object.getOwnPropertyDescriptor(Controller.prototype, handler)
        ?.value as unknown,
    getClass: () => Controller,
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => ({ headers: authorization ? { authorization } : {} }),
    }),
  } as unknown as ExecutionContext;
}

describe('isPublicRoute', () => {
  const reflector = new Reflector();
  const saved = process.env[FLAG];
  afterEach(() => setFlag(saved));

  it('is public for @Public() regardless of a token, never for an undecorated handler', () => {
    expect(isPublicRoute(reflector, contextFor('open', 'Bearer x'))).toBe(true);
    expect(isPublicRoute(reflector, contextFor('closed'))).toBe(false);
  });

  it('opens a @PublicIf() route only while its flag is true', () => {
    setFlag(undefined);
    expect(isPublicRoute(reflector, contextFor('conditional'))).toBe(false);
    setFlag('true');
    expect(isPublicRoute(reflector, contextFor('conditional'))).toBe(true);
    setFlag('false'); // a non-empty string; implicit conversion would have opened the route
    expect(isPublicRoute(reflector, contextFor('conditional'))).toBe(false);
  });

  it('treats a request carrying a bearer token as protected even while the flag is true', () => {
    setFlag('true');
    expect(
      isPublicRoute(reflector, contextFor('conditional', 'Bearer abc.def.ghi')),
    ).toBe(false);
    expect(isPublicRoute(reflector, contextFor('conditional', 'Bearer '))).toBe(
      true,
    );
    expect(
      isPublicRoute(reflector, contextFor('conditional', 'Basic abc')),
    ).toBe(true);
  });
});
