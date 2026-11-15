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
    { key: 'ProductionPeriods', count: 4 },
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
  recordName: null,
  summaryRest: null,
  details: null,
  ...patch,
});

const SETTINGS_CHANGE = 'Changed plant settings of Marun HDPE: week start monday → saturday. '.repeat(3).trim();
/** As the server sends it (UI review 63.4): the record's name and the rest of the summary as fields of their own. */
export const TASK_ENTRY = entry('e1', { action: 'CREATE', entityType: 'Task', entityId: 't1', message: 'Created task · Replace seal', recordName: 'Replace seal' });
export const SESSION_ENTRY = entry('e4', { action: 'LOGIN', entityType: 'USER', entityId: 'admin', message: 'Signed in', summaryRest: 'Signed in' });
const ADDED = 'Added action to investigation · Re-calibrate the knife pressure regulator';
export const ENTRIES = [
  TASK_ENTRY,
  entry('e2', { message: SETTINGS_CHANGE, summaryRest: SETTINGS_CHANGE }),
  entry('e3', { action: 'CREATE', entityType: 'UserScope', entityId: 'g1', message: null }),
  SESSION_ENTRY,
  entry('e5', { action: 'CREATE', entityType: 'RCA', entityId: 'c1', message: ADDED, summaryRest: ADDED }),
  entry('e6', { entityType: 'ProductionPeriods', entityId: 'p1', message: 'Changed production period · 14 Nov day', recordName: '14 Nov day' }),
];

/** A period of sign-ins and views only: with the switch off nothing is asked for (UI review 63.9). */
export const SIGN_INS_ONLY = { ...SUMMARY, total: 2024, byAction: [{ key: 'LOGIN', count: 1904 }, { key: 'LOGOUT', count: 120 }] };

export interface AuditWorld {
  entries?: unknown[];
  failEntries?: boolean;
  summary?: typeof SUMMARY;
}

const ONE: Readonly<Record<string, unknown>> = { '/audit-logs/e1': TASK_ENTRY, '/audit-logs/e4': SESSION_ENTRY };

function reply(call: V2Call, world: AuditWorld): Response | undefined {
  const path = call.url.pathname.replace('/api/v2', '');
  if (path === '/audit-logs/summary') return jsonResponse(200, world.summary ?? SUMMARY);
  if (path === '/audit-logs') return world.failEntries ? jsonResponse(500, errorBody('INTERNAL', 'Failed')) : jsonResponse(200, listPage(world.entries ?? ENTRIES));
  return ONE[path] ? jsonResponse(200, ONE[path]) : undefined;
}

export function stubAudit(world: AuditWorld = {}): V2Call[] {
  return stubV2Fetch((call) => reply(call, world));
}
