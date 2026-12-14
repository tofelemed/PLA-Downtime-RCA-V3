import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

/**
 * The page 60 world (HDPE-TRAIN, test-only): a few of the plant's users with their plant roles, Grace granted in from
 * Demo Plant 2, a deactivated user and Reza's grants. Mock the auth and plant contexts and the plant zone in the test.
 */
interface UserSeed {
  id: string;
  name: string;
  role: string;
  plantRoles: string[];
}

const user = ({ id, name, role, plantRoles }: UserSeed, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  email: `${id}@hdpe-train.mpc`,
  role,
  plantRoles,
  isActive: true,
  tenantId: 'tenant-a',
  tenantName: 'HDPE plant',
  organizationId: 'org-1',
  organizationName: 'MPC',
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
  manageable: true,
  accessManageable: true,
  ...extra,
});

export const REZA = user({ id: 'reza', name: 'Reza', role: 'Manager', plantRoles: ['manager_approver'] });
export const SARA = user({ id: 'sara', name: 'Sara', role: 'Analyst', plantRoles: ['production_accountant'] });
export const GRACE = user({ id: 'grace', name: 'Grace', role: 'Operator', plantRoles: ['viewer'] }, { tenantId: 'tenant-b', tenantName: 'Demo Plant 2', manageable: false });
export const KAMRAN = user({ id: 'kamran', name: 'Kamran', role: 'Analyst', plantRoles: ['finance_approver'] }, { isActive: false });
export const USERS = [GRACE, REZA, SARA];

/** grants of this year, so their dates read without the year (the short plant form) */
const THIS_YEAR = new Date().getFullYear();

export const REZA_GRANTS = [
  {
    id: 'g-home',
    userId: 'reza',
    userName: 'Reza',
    scopeKind: 'tenant',
    scopeId: 'tenant-a',
    scopeName: null,
    role: 'manager_approver',
    createdAt: `${THIS_YEAR}-10-18T12:29:00Z`,
    createdByName: 'HDPE-TRAIN administrator',
    lock: 'home_role',
  },
  {
    id: 'g-viewer',
    userId: 'reza',
    userName: 'Reza',
    scopeKind: 'tenant',
    scopeId: 'tenant-a',
    scopeName: null,
    role: 'viewer',
    createdAt: `${THIS_YEAR}-10-19T06:00:00Z`,
    createdByName: null,
    lock: null,
  },
];

export interface UsersWorld {
  /** `/users` rows (default: Grace, Reza, Sara; Kamran too when `?isActive` is not true) */
  users?: readonly unknown[];
  /** Reza's grants (default `REZA_GRANTS`) */
  grants?: unknown[];
  /** `PATCH /users/:id` is refused (409, the e-mail is taken) */
  refusePatch?: boolean;
}

function usersPage(call: V2Call, world: UsersWorld): Response {
  const active = call.url.searchParams.get('isActive');
  const rows = world.users ?? (active === 'true' ? USERS : [...USERS, KAMRAN]);
  return jsonResponse(200, listPage([...rows]));
}

const ONE: Readonly<Record<string, unknown>> = { reza: REZA, grace: GRACE, sara: SARA, kamran: KAMRAN };

/** `GET` / `PATCH /users/:id` */
function oneUser(call: V2Call, id: string, world: UsersWorld): Response {
  if (call.method === 'PATCH' && world.refusePatch) return jsonResponse(409, errorBody('EMAIL_TAKEN', 'This e-mail is already in use.'));
  if (call.method === 'PATCH') return jsonResponse(200, { ...(ONE[id] as object), ...call.body });
  return ONE[id] ? jsonResponse(200, ONE[id]) : jsonResponse(404, { code: 'NOT_FOUND', message: 'Not found' });
}

function reply(call: V2Call, world: UsersWorld): Response | undefined {
  const path = call.url.pathname.replace('/api/v2', '');
  if (path === '/users') return usersPage(call, world);
  if (path === '/users/grantable-roles') return jsonResponse(200, { roles: ['Manager', 'Analyst', 'Operator'], scopeRoles: ['viewer', 'operator'] });
  if (path === '/user-scopes') return jsonResponse(200, listPage(call.url.searchParams.get('userId') === 'reza' ? (world.grants ?? REZA_GRANTS) : []));
  const id = /^\/users\/([^/]+)$/.exec(path)?.[1];
  return id ? oneUser(call, id, world) : undefined;
}

export function stubUsers(world: UsersWorld = {}): V2Call[] {
  return stubV2Fetch((call) => reply(call, world));
}
