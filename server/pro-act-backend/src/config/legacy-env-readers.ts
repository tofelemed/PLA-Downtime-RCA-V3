/** An allowlisted file that still reads its keys from the environment until the phase that moves them. */
export interface LegacyEnvReader {
  keys: readonly string[];
  /** fix-plan task that removes the direct reads (04_FIX_PLAN.md) */
  removedIn: string;
}

/**
 * The only `process.env` / `legacyEnvInt` reads left outside `src/config` and the applied migrations (task
 * 0.5b). The plant business rules left the environment in P6.6 (reminder timings: the `work_reminders` plant rule,
 * decision 26; concurrent products: per unit, from its profiles); the PI connector goes with its code in Phase 8. External-report keys
 * have no reader outside the applied migration `1794010200000-RestatementPostingSourceStatus`.
 */
export const LEGACY_ENV_READERS: Readonly<Record<string, LegacyEnvReader>> = {
  'src/integration/pi/pi-batch.ts': {
    keys: ['PI_BATCH_SIZE'],
    removedIn: 'P8.1',
  },
  'src/integration/pi/pi-client-factory.ts': {
    keys: [
      'PI_HTTP_TIMEOUT_MS',
      'PI_HTTP_MAX_ATTEMPTS',
      'PI_HTTP_RETRY_BASE_MS',
      'PI_HTTP_MAX_RESPONSE_BYTES',
    ],
    removedIn: 'P8.1',
  },
  'src/integration/pi/pi-frame-reader.ts': {
    keys: ['PI_ELEMENT_CACHE_TTL_MS'],
    removedIn: 'P8.1',
  },
  'src/integration/pi/pi-inventory.ts': {
    keys: ['PI_INVENTORY_PAGE_SIZE'],
    removedIn: 'P8.1',
  },
};
