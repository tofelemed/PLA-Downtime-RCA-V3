import 'reflect-metadata';
import { appConfig } from './config/app-config';
import { loadConfigOrExit } from './config/load-config-or-exit';

/**
 * Process entry (`node dist/src/main.js`). The configuration is checked before any module that reads it
 * at import time (AppModule, WorkerModule, auth/jwt.constants) is loaded: an invalid key logs one
 * `Config` error naming every invalid key and exits with code 78, without a stack trace.
 */
async function main(): Promise<void> {
  if (!loadConfigOrExit()) return;
  // PROCESS_ROLE=worker never serves HTTP; dist/src/worker.js is the dedicated entry for that role
  if (appConfig().PROCESS_ROLE === 'worker') {
    const { bootstrapWorker } = await import('./bootstrap-worker');
    await bootstrapWorker();
  } else {
    const { bootstrap } = await import('./bootstrap-api');
    await bootstrap();
  }
}

void main();
