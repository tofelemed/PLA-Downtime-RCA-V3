import 'reflect-metadata';
import { loadConfigOrExit } from './config/load-config-or-exit';

/**
 * Worker process entry (`node dist/src/worker.js`, PROCESS_ROLE=worker): schedulers and jobs only. The
 * configuration is checked before WorkerModule is loaded: an invalid key logs one `Config` error naming
 * every invalid key and exits with code 78, without a stack trace.
 */
async function startWorker(): Promise<void> {
  if (!loadConfigOrExit()) return;
  const { bootstrapWorker } = await import('./bootstrap-worker');
  await bootstrapWorker();
}

// Only run when this file is the process entry.
if (require.main === module) {
  void startWorker();
}
