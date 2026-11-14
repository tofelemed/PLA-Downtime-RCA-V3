import { ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { RateImport } from './entities/rate-import.entity';
import { importedRateRow } from './rate-import-apply';
import { RateImportDecisionsService } from './rate-import-decisions.service';

interface ApplyMock {
  checkImport: jest.Mock;
  applyChecked: jest.Mock;
}

jest.mock('./rate-import-apply', () => ({
  ...jest.requireActual<object>('./rate-import-apply'),
  checkImport: jest.fn(),
  applyChecked: jest.fn(),
}));

const apply = jest.requireMock<ApplyMock>('./rate-import-apply');

const IMPORTER = 'user-reza';
const APPROVER = 'user-maryam';
const context = (userId: string) =>
  ({
    tenantId: 'tenant-a',
    userId,
    isSuperAdmin: false,
  }) as unknown as RequestContext;

function serviceWith(job: Partial<RateImport>) {
  const saved: RateImport[] = [];
  const query = {
    setLock: () => query,
    where: () => query,
    getOne: () => Promise.resolve(job),
  };
  const manager = {
    createQueryBuilder: () => query,
    save: (row: RateImport) => {
      saved.push(row);
      return Promise.resolve(row);
    },
  };
  const repo = {
    manager: {
      transaction: (work: (m: typeof manager) => unknown) => work(manager),
    },
  } as unknown as Repository<RateImport>;
  return { service: new RateImportDecisionsService(repo), saved };
}

describe('RateImportDecisionsService (owner D24, page 53 Ask 53.2)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('approval by another manager approver stores the rows and completes the import in their name', async () => {
    apply.checkImport.mockResolvedValue({
      total: 2,
      rows: [{}, {}],
      errors: [],
    });
    apply.applyChecked.mockResolvedValue({
      rows: 2,
      inserted: 2,
      retired: 1,
      errors: 0,
    });
    const { service, saved } = serviceWith({
      id: 'imp-1',
      state: 'awaiting_approval',
      importedBy: IMPORTER,
    });
    const done = await service.approve(context(APPROVER), 'imp-1');
    expect(apply.applyChecked).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'imp-1' }),
      expect.anything(),
      APPROVER,
    );
    expect(done).toMatchObject({
      state: 'completed',
      decidedBy: APPROVER,
      counts: { inserted: 2, retired: 1 },
    });
    expect(saved).toHaveLength(1);
  });

  it('the importer is refused before anything is checked or stored', async () => {
    const { service, saved } = serviceWith({
      id: 'imp-1',
      state: 'awaiting_approval',
      importedBy: IMPORTER,
    });
    await expect(
      service.approve(context(IMPORTER), 'imp-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(apply.checkImport).not.toHaveBeenCalled();
    expect(saved).toHaveLength(0);
  });

  it('a document that no longer passes its checks is failed with its report, nothing stored', async () => {
    const report = [
      { line: 3, code: 'rate_overlap', message: 'overlaps an approved rate' },
    ];
    apply.checkImport.mockResolvedValue({ total: 4, rows: [], errors: report });
    const { service } = serviceWith({
      id: 'imp-1',
      state: 'awaiting_approval',
      importedBy: IMPORTER,
    });
    const done = await service.approve(context(APPROVER), 'imp-1');
    expect(apply.applyChecked).not.toHaveBeenCalled();
    expect(done).toMatchObject({
      state: 'failed',
      report,
      counts: { rows: 4, inserted: 0, errors: 1 },
    });
  });

  it('a return keeps the reason and stores nothing', async () => {
    const { service } = serviceWith({
      id: 'imp-1',
      state: 'awaiting_approval',
      importedBy: IMPORTER,
    });
    const done = await service.return(
      context(APPROVER),
      'imp-1',
      '  Wrong month  ',
    );
    expect(done).toMatchObject({
      state: 'returned',
      returnReason: 'Wrong month',
      decidedBy: APPROVER,
    });
    expect(apply.applyChecked).not.toHaveBeenCalled();
  });

  it('approval makes the rates approved: each imported row is an approved version of the importer, approved by the approver', () => {
    const at = new Date('2026-11-14T08:00:00Z');
    const row = importedRateRow({
      job: {
        tenantId: 'tenant-a',
        externalId: 'FC-2026-11',
        id: 'imp-1',
        importedBy: IMPORTER,
      },
      kind: 'forecast',
      row: {
        line: 2,
        profileId: 'p1',
        rate: '28',
        timebase: 'h',
        from: at,
        to: null,
      } as never,
      version: 3,
      approval: { by: APPROVER, at },
    });
    expect(row).toMatchObject({
      state: 'approved',
      approvedBy: APPROVER,
      approvedAt: at,
      createdBy: IMPORTER,
      source: 'import',
      version: 3,
      rateImportId: 'imp-1',
    });
  });
});
