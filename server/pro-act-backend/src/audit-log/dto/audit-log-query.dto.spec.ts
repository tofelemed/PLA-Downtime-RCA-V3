import { rejectedFields } from '../../../test/support/dto-validation';
import { AuditLogQueryDto } from './audit-log-query.dto';

describe('AuditLogQueryDto (v1 GET /audit-logs, R4)', () => {
  it('takes the filters the route reads, the window as instants with seconds and an offset', async () => {
    expect(
      await rejectedFields(AuditLogQueryDto, {
        tenantId: 't-1',
        userId: 'u-1',
        entityType: 'Task',
        entityId: 'e-1',
        action: 'UPDATE',
        startDate: '2026-11-01T00:00:00+03:30',
        endDate: '2026-11-02T00:00:00Z',
        limit: '50',
        offset: '100',
      }),
    ).toEqual([]);
    expect(await rejectedFields(AuditLogQueryDto, {})).toEqual([]);
  });

  it('refuses an offset-less, seconds-less or date-only window naming the field', async () => {
    expect(
      await rejectedFields(AuditLogQueryDto, {
        startDate: '2026-11-01T00:00:00',
        endDate: '2026-11-02T00:00Z',
      }),
    ).toEqual(['endDate', 'startDate']);
    expect(
      await rejectedFields(AuditLogQueryDto, { endDate: '2026-11-02' }),
    ).toEqual(['endDate']);
  });
});
