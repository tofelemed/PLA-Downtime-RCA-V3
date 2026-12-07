/**
 * Failures worth another attempt (I11): the database refused or lost the work, the work itself is sound. Postgres
 * `40001` serialization failure, `40P01` deadlock, `55P03` lock not available, `57014` statement timeout, `53300` too
 * many connections, `57P01` admin shutdown, `08000` / `08003` / `08006` connection errors; Node socket errors; and a
 * connection the pool lost without a code.
 */
const TRANSIENT_CODES: ReadonlySet<string> = new Set([
  '40001',
  '40P01',
  '55P03',
  '57014',
  '53300',
  '57P01',
  '08000',
  '08003',
  '08006',
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
]);

const TRANSIENT_MESSAGE = /Connection terminated/;

function codeOf(error: object): string | null {
  const own = (error as { code?: unknown }).code;
  if (typeof own === 'string') return own;
  // a TypeORM QueryFailedError keeps the driver's error (with its code) as `driverError`
  const driver = (error as { driverError?: unknown }).driverError;
  if (typeof driver !== 'object' || driver === null) return null;
  const code = (driver as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

export function isTransientError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = codeOf(error);
  if (code !== null && TRANSIENT_CODES.has(code)) return true;
  return error instanceof Error && TRANSIENT_MESSAGE.test(error.message);
}
