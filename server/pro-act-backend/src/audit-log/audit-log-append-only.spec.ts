import { inventoryRoutes } from '../common/security/route-guard-inventory';
import { AuditLogController } from './audit-log.controller';
import { AuditLogService } from './audit-log.service';

describe('the request log is append-only (page 63 Ask 63.3, owner D24)', () => {
  const routes = inventoryRoutes([AuditLogController]).map(
    (entry) => `${entry.method} ${entry.path}`,
  );

  it('keeps reading and writing entries', () => {
    expect(routes).toEqual(
      expect.arrayContaining([
        'GET /audit-logs',
        'GET /audit-logs/:id',
        'POST /audit-logs',
      ]),
    );
  });

  it('offers no route that edits or deletes an entry, not even to a super administrator', () => {
    expect(
      routes.filter((route) => /^(PUT|PATCH|DELETE) /.test(route)),
    ).toEqual([]);
  });

  it('has no service method that edits or deletes an entry (only the retention job deletes old ones)', () => {
    expect('update' in AuditLogService.prototype).toBe(false);
    expect('remove' in AuditLogService.prototype).toBe(false);
  });
});
