import { Logger } from '@nestjs/common';
import { AppConfigError, appConfig } from './app-config';

/** `EX_CONFIG` (sysexits.h): the process refuses to start on an invalid configuration. */
const EXIT_CONFIG = 78;

/**
 * The configuration check of the process entries (`main.ts`, `worker.ts`), run before any module that
 * reads the configuration at import time is loaded. An invalid configuration logs one `Config` error
 * naming every invalid key (no stack trace), sets exit code 78 and returns false, so the entry loads
 * nothing else and the process ends once the log line is flushed. Any other error is rethrown.
 */
export function loadConfigOrExit(): boolean {
  try {
    appConfig();
    return true;
  } catch (error) {
    if (!(error instanceof AppConfigError)) throw error;
    new Logger('Config').error(error.message);
    process.exitCode = EXIT_CONFIG;
    return false;
  }
}
