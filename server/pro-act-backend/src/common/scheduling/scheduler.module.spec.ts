import { Injectable } from '@nestjs/common';
import { Cron, CronExpression, SchedulerRegistry } from '@nestjs/schedule';
import { Test, TestingModule } from '@nestjs/testing';
import { loadAppConfig, resetAppConfigForTests } from '../../config/app-config';
import { getProcessRole, ProcessRole } from './process-role';
import { SchedulerModule } from './scheduler.module';
import { ShutdownCoordinator } from './shutdown-coordinator.service';

/** Fires every second when (and only when) ScheduleModule is active; proves decorator inertness. */
@Injectable()
class EverySecondProbe {
  ticks = 0;

  @Cron(CronExpression.EVERY_SECOND)
  tick(): void {
    this.ticks += 1;
  }
}

/** A minute cron that reports each run to the spec (stands for any worker-only job). */
const minuteRuns = jest.fn();

@Injectable()
class EveryMinuteJob {
  @Cron(CronExpression.EVERY_MINUTE)
  run(): void {
    minuteRuns();
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('SchedulerModule (PROCESS_ROLE gating)', () => {
  let app: TestingModule;

  async function boot(role: ProcessRole): Promise<TestingModule> {
    minuteRuns.mockClear();
    const moduleRef = await Test.createTestingModule({
      imports: [SchedulerModule.register(role)],
      providers: [EverySecondProbe, ShutdownCoordinator, EveryMinuteJob],
    }).compile();
    // init() runs onModuleInit (ScheduleExplorer) and onApplicationBootstrap (cron mount)
    return moduleRef.init();
  }

  afterEach(async () => {
    await app?.close();
  });

  describe('role api', () => {
    it('registers no scheduler and never invokes @Cron methods', async () => {
      app = await boot('api');

      expect(() => app.get(SchedulerRegistry)).toThrow();

      // EVERY_SECOND crosses at least one second boundary in this window
      await sleep(1200);
      expect(app.get(EverySecondProbe).ticks).toBe(0);
      expect(minuteRuns).not.toHaveBeenCalled();
    });
  });

  describe.each<ProcessRole>(['worker', 'all'])('role %s', (role) => {
    it('registers the minute cron and the probe', async () => {
      app = await boot(role);
      const registry = app.get(SchedulerRegistry);
      const jobs = [...registry.getCronJobs().values()];

      expect(jobs).toHaveLength(2);
      const minuteJob = jobs.find(
        (job) => job.cronTime.source === CronExpression.EVERY_MINUTE,
      );
      expect(minuteJob).toBeDefined();
      expect(minuteJob?.isActive).toBe(true);

      // Firing the registered job reaches the decorated method
      await minuteJob?.fireOnTick();
      await sleep(0);
      expect(minuteRuns).toHaveBeenCalledTimes(1);
    });
  });

  describe('register() without an argument', () => {
    const original = process.env.PROCESS_ROLE;

    afterEach(() => {
      if (original === undefined) delete process.env.PROCESS_ROLE;
      else process.env.PROCESS_ROLE = original;
      resetAppConfigForTests();
    });

    it('reads PROCESS_ROLE from the environment', async () => {
      process.env.PROCESS_ROLE = 'api';
      resetAppConfigForTests();
      app = await Test.createTestingModule({
        imports: [SchedulerModule.register()],
      })
        .compile()
        .then((moduleRef) => moduleRef.init());
      expect(() => app.get(SchedulerRegistry)).toThrow();
    });
  });
});

describe('getProcessRole', () => {
  const roleOf = (raw?: string) =>
    getProcessRole(loadAppConfig({ PROCESS_ROLE: raw }));

  it('defaults to "all" when PROCESS_ROLE is unset or blank', () => {
    expect(roleOf()).toBe('all');
    expect(roleOf('  ')).toBe('all');
  });

  it('accepts api, worker and all case-insensitively', () => {
    expect(roleOf('api')).toBe('api');
    expect(roleOf(' Worker ')).toBe('worker');
    expect(roleOf('ALL')).toBe('all');
  });

  it('rejects unknown values instead of silently running a default', () => {
    expect(() => roleOf('scheduler')).toThrow(/PROCESS_ROLE: must be one of/);
  });
});
