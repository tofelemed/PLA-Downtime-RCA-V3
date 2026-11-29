import { AppConfigError } from './app-config';

/** The zone of every backend process: instants are stored and computed in UTC (A07). */
const PROCESS_TIME_ZONE = 'UTC';

/**
 * Pins the Node process to UTC before anything reads the clock, so `new Date(y, m, d)`, `getHours()` and
 * `Intl` mean UTC on every host, whatever zone the server or a developer's machine runs in. Node applies
 * a run-time `process.env.TZ` assignment at once. There is no `env` parameter: it checks the real
 * process, so it writes the real process. Throws an `AppConfigError` naming `TZ` when the zone still does
 * not resolve to UTC; the process entries exit 78 on it like on any invalid configuration.
 */
export function pinProcessTimeZone(): void {
  process.env.TZ = PROCESS_TIME_ZONE;
  if (Intl.DateTimeFormat().resolvedOptions().timeZone === PROCESS_TIME_ZONE) {
    return;
  }
  throw new AppConfigError([
    { key: 'TZ', reason: 'the process time zone could not be pinned to UTC' },
  ]);
}
