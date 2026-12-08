import type { Response } from 'express';
import { anonymousContext } from '../../common/context/request-context';
import { CadenceRebuildJobsService } from '../../cadence/cadence-rebuild-jobs.service';
import {
  CadenceApproval,
  CadenceRequestsService,
} from '../../cadence/cadence-requests.service';
import { UnitPeriodGrainsV2Controller } from './unit-period-grains-v2.controller';
import { UnitCadenceRequestV2View } from './unit-period-grains-v2.view';

const REQUEST_ID = '00000000-0000-4000-8000-000000000001';

function approveWith(outcome: CadenceApproval) {
  const requests = {
    approve: jest.fn().mockResolvedValue(outcome),
  } as unknown as CadenceRequestsService;
  const controller = new UnitPeriodGrainsV2Controller(
    requests,
    {} as CadenceRebuildJobsService,
  );
  const status = jest.fn();
  const response = { status } as unknown as Response;
  const answer = controller.approve(
    anonymousContext('cadence-approve'),
    REQUEST_ID,
    { reason: 'ok' },
    response,
  );
  return { answer, status };
}

describe('cadence approval answers (P7 perf C)', () => {
  it('a small rebuild answers the decided request with 200', async () => {
    const body = { requestId: REQUEST_ID } as UnitCadenceRequestV2View;
    const { answer, status } = approveWith({ kind: 'done', body });
    await expect(answer).resolves.toBe(body);
    expect(status).not.toHaveBeenCalled();
  });

  it('a large rebuild answers 202 with the job id and its status address', async () => {
    const body = {
      jobId: 'job-1',
      statusUrl: '/api/v2/unit-period-grains/rebuild-jobs/job-1',
    };
    const { answer, status } = approveWith({ kind: 'job', body });
    await expect(answer).resolves.toEqual(body);
    expect(status).toHaveBeenCalledWith(202);
  });
});
