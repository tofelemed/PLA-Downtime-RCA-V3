/**
 * Jest `setupFiles` of the unit and fixtures projects (jest.config.js): `dotenv` is an automatic mock, so
 * `appConfig()` never loads the developer's `.env` and every suite sees `process.env` and the schema
 * defaults only. Integration suites load `.env` on purpose in test/integration/setup-env.ts.
 */
jest.mock('dotenv');

export {};
