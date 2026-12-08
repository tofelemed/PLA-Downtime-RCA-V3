import { Global, Module } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { ProcessRole } from '../scheduling/process-role';
import { SchedulerModule } from '../scheduling/scheduler.module';
import { ShutdownCoordinator } from '../scheduling/shutdown-coordinator.service';
import { ThrottleBucketsModule } from './throttle-buckets.module';

/** What CommonModule and TypeOrmModule provide globally in the real processes. */
@Global()
@Module({
  providers: [
    ShutdownCoordinator,
    { provide: getDataSourceToken(), useValue: { query: jest.fn() } },
  ],
  exports: [ShutdownCoordinator, getDataSourceToken()],
})
class GlobalsModule {}

/** AppModule and WorkerModule both import the module; only processes that run schedulers purge. */
describe('ThrottleBucketsModule purge by process role', () => {
  let app: TestingModule;

  async function boot(role: ProcessRole): Promise<TestingModule> {
    const moduleRef = await Test.createTestingModule({
      imports: [
        GlobalsModule,
        SchedulerModule.register(role),
        ThrottleBucketsModule,
      ],
    }).compile();
    return moduleRef.init();
  }

  afterEach(async () => {
    await app?.close();
  });

  it('never schedules the purge in an API-only process', async () => {
    app = await boot('api');
    expect(() => app.get(SchedulerRegistry)).toThrow();
  });

  it.each<ProcessRole>(['all', 'worker'])(
    'schedules the hourly purge in role %s',
    async (role) => {
      app = await boot(role);
      expect(app.get(SchedulerRegistry).getCronJobs().size).toBe(1);
    },
  );
});
