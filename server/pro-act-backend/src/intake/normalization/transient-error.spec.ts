import { QueryFailedError } from 'typeorm';
import { isTransientError } from './transient-error';

const pgError = (code: string): Error =>
  Object.assign(new Error(`pg ${code}`), { code });

/** I11: which failures of a normaliser are worth another attempt. */
describe('isTransientError', () => {
  it.each([
    '40001',
    '40P01',
    '55P03',
    '57014',
    '53300',
    '57P01',
    '08000',
    '08003',
    '08006',
  ])('pg %s is transient', (code) => {
    expect(isTransientError(pgError(code))).toBe(true);
  });

  it.each(['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT'])(
    'Node %s is transient',
    (code) => {
      expect(isTransientError(pgError(code))).toBe(true);
    },
  );

  it('a TypeORM QueryFailedError carries the driver code', () => {
    const driver = Object.assign(new Error('deadlock detected'), {
      code: '40P01',
    });
    const error = new QueryFailedError('UPDATE x', [], driver);
    expect(isTransientError(error)).toBe(true);
  });

  it('a lost connection without a code is transient by its message', () => {
    expect(
      isTransientError(new Error('Connection terminated unexpectedly')),
    ).toBe(true);
  });

  it.each([
    ['a unique violation', pgError('23505')],
    ['a check violation', pgError('23514')],
    ['a plain error', new Error('bad mapping')],
    ['a string', 'boom'],
    ['null', null],
    ['an object with a numeric code', { code: 40001 }],
  ])('%s is not transient', (_label, error) => {
    expect(isTransientError(error)).toBe(false);
  });
});
