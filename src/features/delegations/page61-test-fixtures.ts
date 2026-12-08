import type { RoleDelegationView } from '@/api/v2/types/role-delegations';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

/** Delegations of this year read without the year (the short plant form). */
const THIS_YEAR = new Date().getFullYear();

const base: RoleDelegationView = {
  id: 'd1',
  delegatorId: 'jonas',
  delegatorName: 'Jonas Weber',
  delegateId: 'fatima',
  delegateName: 'Fatima Haddad',
  role: 'manager_approver',
  scopeKind: 'unit',
  scopeId: 'unit-100',
  validFrom: `${THIS_YEAR}-11-12T02:30:00.000Z`,
  validUntil: '2099-11-26T02:30:00.000Z',
  reason: 'Demo: planned shutdown leave cover for unit100',
  inForce: true,
  revokedAt: null,
  revokedBy: null,
  revokeReason: null,
  createdBy: 'jonas',
  createdAt: `${THIS_YEAR}-11-11T09:12:00.000Z`,
  rowVersion: 1,
};

/** The demo plant's delegation in force (page 61 before shot), ending this year so the range reads short. */
export const IN_FORCE: RoleDelegationView = { ...base, validUntil: `${THIS_YEAR}-11-26T02:30:00.000Z` };
/** An instant inside IN_FORCE's window: the page offers Revoke only while `validUntil` is still ahead of its clock. */
export const IN_FORCE_NOW = `${THIS_YEAR}-11-20T00:00:00.000Z`;
export const PLANNED: RoleDelegationView = {
  ...base,
  id: 'd2',
  scopeKind: 'tenant',
  scopeId: 'tenant-a',
  validFrom: '2099-01-01T00:00:00.000Z',
  validUntil: '2099-01-20T00:00:00.000Z',
  reason: 'Training week',
  inForce: false,
};
export const ENDED: RoleDelegationView = { ...PLANNED, id: 'd3', validFrom: '2020-01-01T00:00:00.000Z', validUntil: '2020-01-10T00:00:00.000Z', reason: 'Old leave' };
export const REVOKED: RoleDelegationView = {
  ...PLANNED,
  id: 'd4',
  validFrom: `${THIS_YEAR}-11-01T00:00:00.000Z`,
  validUntil: '2099-01-01T00:00:00.000Z',
  reason: 'Conference',
  revokedAt: `${THIS_YEAR}-11-13T10:42:00.000Z`,
  revokedBy: 'reza',
  revokeReason: 'Back early',
};

export const PEOPLE = [
  { id: 'jonas', name: 'Jonas Weber', isActive: true },
  { id: 'fatima', name: 'Fatima Haddad', isActive: true },
  { id: 'reza', name: 'Reza', isActive: true },
  { id: 'sara', name: 'Sara', isActive: true },
];

/** Members holding a delegable role, as `GET /users?plantRoles=…` answers an administrator. */
export const HOLDERS = [
  { id: 'reza', name: 'Reza', plantRoles: ['manager_approver'], isActive: true },
  { id: 'sara', name: 'Sara', plantRoles: ['production_accountant', 'production_engineer'], isActive: true },
];

export interface DelegationsWorld {
  /** the list's pages by cursor ('' = first page) */
  pages?: Readonly<Record<string, { items: RoleDelegationView[]; next: string | null }>>;
  /** POST /role-delegations answers this refusal */
  refuseCreate?: { status: number; code: string; message: string };
}

const DEFAULT_PAGES = { '': { items: [IN_FORCE, PLANNED, ENDED, REVOKED], next: null } };

function listReply(call: V2Call, world: DelegationsWorld): Response {
  const page = (world.pages ?? DEFAULT_PAGES)[call.url.searchParams.get('cursor') ?? ''];
  return jsonResponse(200, listPage(page?.items ?? [], page?.next ?? null));
}

function createReply(world: DelegationsWorld): Response {
  const refusal = world.refuseCreate;
  return refusal ? jsonResponse(refusal.status, errorBody(refusal.code, refusal.message)) : jsonResponse(201, IN_FORCE);
}

function reply(call: V2Call, world: DelegationsWorld): Response | undefined {
  const path = call.url.pathname.replace('/api/v2', '');
  if (path === '/role-delegations') return call.method === 'POST' ? createReply(world) : listReply(call, world);
  if (path.endsWith('/revoke')) return jsonResponse(200, { ...REVOKED, id: path.split('/')[2] });
  if (path === '/users/directory') return jsonResponse(200, listPage(PEOPLE));
  if (path === '/users') return jsonResponse(200, listPage(HOLDERS));
  if (path === '/units') return jsonResponse(200, listPage([{ id: 'unit-100', name: 'unit100' }]));
  return undefined;
}

export function stubDelegations(world: DelegationsWorld = {}): V2Call[] {
  return stubV2Fetch((call) => reply(call, world));
}
