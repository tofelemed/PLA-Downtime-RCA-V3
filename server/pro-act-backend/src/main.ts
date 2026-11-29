import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { AppConfig, AppConfigError, appConfig } from './config/app-config';

/**
 * Process entry (`node dist/src/main.js`). The configuration is checked before any module that reads the
 * environment at import time (AppModule, WorkerModule, auth/jwt.constants) is loaded: an invalid key logs
 * one `Config` error naming every invalid key and exits with code 78, without a stack trace.
 */
async function main(): Promise<void> {
  let config: AppConfig;
  try {
    config = appConfig();
  } catch (error) {
    if (!(error instanceof AppConfigError)) throw error;
    new Logger('Config').error(error.message);
    process.exitCode = 78;
    return;
  }
  // PROCESS_ROLE=worker never serves HTTP; dist/src/worker.js is the dedicated entry for that role
  if (config.PROCESS_ROLE === 'worker') {
    const { bootstrapWorker } = await import('./bootstrap-worker');
    await bootstrapWorker();
  } else {
    const { bootstrap } = await import('./bootstrap-api');
    await bootstrap();
  }
}

void main();
