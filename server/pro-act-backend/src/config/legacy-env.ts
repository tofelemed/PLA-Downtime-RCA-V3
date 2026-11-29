/**
 * Positive integer from the environment, or `fallback` (an invalid or ≤ 0 value also gives the fallback).
 * The one reader left for the allowlisted files of `LEGACY_ENV_READERS` until their phase moves the keys
 * out of the environment; every other setting is read through `appConfig()`.
 */
export function legacyEnvInt(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
