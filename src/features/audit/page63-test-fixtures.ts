import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

/** The page 63 world (HDPE-TRAIN, test-only): a 30-day summary of 2,206 entries and four entries. */
export const SUMMARY = {
  total: 2206,
  byAction: [
    { key: 'LOGIN', count: 1904 },
    { key: 'LOGOUT', count: 120 },
    { key: 'CREATE', count: 98 },
    { key: 'UPDATE', count: 72 },
    { key: 'DELETE', count: 4 },
    { key: 'ACCESS_DENIED', count: 8 },
  ],
  byEntityType: [
    { key: 'Task', count: 10 },
    { key: 'Tenant', count: 2 },
  ],
  byDay: [],
  asOf: '2026-11-14T09:41:00.000Z',
};

const entry = (id: string, patch: Record<string, unknown>) => ({
  id,
  timestamp: '2026-11-14T09:41:00.000Z',
  actorId: 'admin',
  actorName: 'HDPE-TRAIN administrator',
  action: 'UPDATE',
  entityType: 'Tenant',
  entityId: 'tenant-a',
  message: null,
  details: null,
  ...patch,
});

export const TASK_ENTRY = entry('e1', { action: 'CREATE', entityType: 'Task', entityId: 't1', message: 'Created task Replace seal' });
export const ENTRIES = [
  TASK_ENTRY,
  entry('e2', { message: 'Changed plant settings of Marun HDPE: week start monday → saturday. '.repeat(3).trim() }),
  entry('e3', { action: 'CREATE', entityType: 'UserScope', entityId: 'g1', message: null }),
  entry('e4', { action: 'LOGIN', entityType: 'USER', entityId: 'admin', message: 'Signed in' }),
];

export interface AuditWorld {
  entries?: unknown[];
  failEntries?: boolean;
}

function reply(call: V2Call, world: AuditWorld): Response | undefined {
  const path = call.url.pathname.replace('/api/v2', '');
  if (path === '/audit-logs/summary') return jsonResponse(200, SUMMARY);
  if (path === '/audit-logs') return world.failEntries ? jsonResponse(500, errorBody('INTERNAL', 'Failed')) : jsonResponse(200, listPage(world.entries ?? ENTRIES));
  if (path === '/audit-logs/e1') return jsonResponse(200, TASK_ENTRY);
  return undefined;
}

export function stubAudit(world: AuditWorld = {}): V2Call[] {
  return stubV2Fetch((call) => reply(call, world));
}
