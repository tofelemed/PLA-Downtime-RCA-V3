import { swaggerEnabled } from './swagger-enabled';

describe('swaggerEnabled', () => {
  it('is on outside production and off in production by default', () => {
    expect(
      swaggerEnabled({ NODE_ENV: 'development', FORGE_SWAGGER: null }),
    ).toBe(true);
    expect(
      swaggerEnabled({ NODE_ENV: 'production', FORGE_SWAGGER: null }),
    ).toBe(false);
  });

  it('follows FORGE_SWAGGER when it is set', () => {
    expect(
      swaggerEnabled({ NODE_ENV: 'production', FORGE_SWAGGER: true }),
    ).toBe(true);
    expect(
      swaggerEnabled({ NODE_ENV: 'development', FORGE_SWAGGER: false }),
    ).toBe(false);
  });
});
