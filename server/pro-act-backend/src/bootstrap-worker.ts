import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { reportTzdataProblems } from './common/startup/report-tzdata';
import { WorkerModule } from './worker.module';

/**
 * Starts the worker process (entry `src/worker.ts`, or `src/main.ts` with PROCESS_ROLE=worker): schedulers and jobs
 * only, no HTTP API. Shutdown hooks make SIGTERM/SIGINT run ShutdownCoordinator, which lets
 * in-flight jobs finish (bounded by SHUTDOWN_DRAIN_TIMEOUT_MS) before TypeORM disconnects.
 */
export async function bootstrapWorker(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  // the zones in use live in the database, reachable only once Nest has started (A11)
  await reportTzdataProblems(app.get(DataSource));
  app.enableShutdownHooks();
  new Logger('Worker').log(
    'Worker process started: schedulers active, HTTP API disabled',
  );
}
