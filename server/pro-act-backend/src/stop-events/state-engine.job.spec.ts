import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ShutdownCoordinator } from '../common/scheduling/shutdown-coordinator.service';
import { policyNotApproved } from '../policies/policy-errors';
import { DerivedStopEngineService } from './derived-stop-engine.service';
import { StateEngineJob } from './state-engine.job';

const UNITS = [
  { tenant_id: 'plant-a', unit_id: 'unit-a1' },
  { tenant_id: 'plant-a', unit_id: 'unit-a2' },
  { tenant_id: 'plant-b', unit_id: 'unit-b1' },
];

describe('StateEngineJob', () => {
  let warn: jest.SpyInstance;
  let debug: jest.SpyInstance;
  let processUnit: jest.Mock;

  const job = () =>
    new StateEngineJob(
      { query: jest.fn().mockResolvedValue(UNITS) } as unknown as DataSource,
      { processUnit } as unknown as DerivedStopEngineService,
      new ShutdownCoordinator(),
    );

  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    debug = jest
      .spyOn(Logger.prototype, 'debug')
      .mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    processUnit = jest.fn((scope: { tenantId: string; unitId: string }) =>
      scope.tenantId === 'plant-a'
        ? Promise.reject(policyNotApproved('oee_policy', scope.unitId))
        : Promise.resolve({ created: 2, updated: 0, retracted: 0 }),
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('skips a plant without approved OEE rules with one debug line per plant, no warn, and runs the others', async () => {
    const runner = job();

    expect(await runner.sweep()).toBe(2);
    expect(await runner.sweep()).toBe(2);

    expect(warn).not.toHaveBeenCalled();
    expect(debug).toHaveBeenCalledTimes(1);
    expect(debug).toHaveBeenCalledWith(
      'plant plant-a skipped: no approved OEE rules',
    );
    expect(processUnit).toHaveBeenCalledTimes(6);
  });

  it('still warns for any other failure', async () => {
    processUnit.mockRejectedValue(new Error('boom'));

    await job().sweep();

    expect(warn).toHaveBeenCalledTimes(3);
    expect(debug).not.toHaveBeenCalled();
  });
});
