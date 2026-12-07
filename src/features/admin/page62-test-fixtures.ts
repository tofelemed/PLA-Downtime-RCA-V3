import type { LossAccountingInForceView, LossAccountingPolicyView, LossAccountingVersionView } from '@/api/v2/types/loss-accounting';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

/** The page 62 world (HDPE-TRAIN, test-only): the plant record, loss accounting versions 1–3, a unit attribute, branding. */
const THIS_YEAR = new Date().getFullYear();

export const UNIT_ID = 'unit-ext1';
export const PRODUCT_ID = 'prod-a';

export const PLANT = {
  id: 'tenant-a',
  name: 'HDPE-TRAIN',
  code: 'HDPE-TRAIN',
  organizationName: 'Marun',
  timezone: 'Asia/Tehran',
  calendarSystem: 'gregorian',
  digits: 'latin',
  weekStart: 'saturday',
  weekendDays: [4, 5],
};

export const DECLARED: LossAccountingPolicyView = {
  grain: 'day',
  lossBasis: 'declared',
  targetSource: 'declared',
  accountingUnitId: UNIT_ID,
  accountingProductId: PRODUCT_ID,
  stopsCrossCheck: true,
  identityTolerance: 0.5,
};

export const IN_FORCE: LossAccountingInForceView = { policyId: 'v2', version: 2, unitId: null, effectiveFrom: `${THIS_YEAR}-10-26T20:30:00.000Z`, notes: null, policy: DECLARED };

export const version = (patch: Partial<LossAccountingVersionView>): LossAccountingVersionView => ({
  id: 'v2',
  version: 2,
  unitId: null,
  state: 'approved',
  inForce: true,
  effectiveFrom: `${THIS_YEAR}-10-26T20:30:00.000Z`,
  effectiveTo: null,
  basedOnId: 'v1',
  createdBy: 'sara',
  createdAt: `${THIS_YEAR}-10-26T10:00:00.000Z`,
  approvedBy: 'reza',
  approvedAt: `${THIS_YEAR}-10-26T11:00:00.000Z`,
  rejectedBy: null,
  rejectedAt: null,
  rejectionReason: null,
  selfDecided: false,
  notes: null,
  requestedEffectiveFrom: null,
  backdateReason: null,
  policy: DECLARED,
  ...patch,
});

export const PROPOSED = version({ id: 'v3', version: 3, state: 'proposed', inForce: false, createdBy: 'mina', createdAt: `${THIS_YEAR}-11-13T07:12:00.000Z`, approvedBy: null, approvedAt: null, effectiveFrom: '2099-01-01T00:00:00.000Z' });
export const VERSIONS = [
  PROPOSED,
  version({}),
  version({ id: 'v1', version: 1, inForce: false, effectiveFrom: `${THIS_YEAR}-10-17T20:30:00.000Z`, basedOnId: null, createdBy: 'admin', policy: { ...DECLARED, grain: 'shift', lossBasis: 'computed', targetSource: 'plan' } }),
];

export const ATTRIBUTE = {
  id: 'a1',
  entityType: 'Unit',
  name: 'room',
  displayName: 'Room',
  description: null,
  dataType: 'string',
  isRequired: true,
  defaultValue: null,
  validationRules: { minLength: null, maxLength: 20, minValue: null, maxValue: null, pattern: null },
  selectOptions: [],
  displayOrder: 1,
  isActive: true,
  scope: 'plant',
  editable: true,
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
};
export const HIDDEN_ATTRIBUTE = { ...ATTRIBUTE, id: 'a3', name: 'old_tag', displayName: 'Old tag', isActive: false };
export const SHARED_ATTRIBUTE = { ...ATTRIBUTE, id: 'a2', scope: 'organization', editable: false };

export const BRANDING = { appName: 'Traverse Forge', appSubtitle: 'Loss accounting', logoInitials: 'TF', primaryColor: null, secondaryColor: null, logoSize: 32, isStored: true, updatedAt: null };

export const PEOPLE = [
  { id: 'mina', name: 'Mina', isActive: true },
  { id: 'reza', name: 'Reza', isActive: true },
  { id: 'sara', name: 'Sara', isActive: true },
  { id: 'admin', name: 'HDPE-TRAIN administrator', isActive: true },
];

export interface AdminWorld {
  plant?: Record<string, unknown>;
  versions?: LossAccountingVersionView[];
  inForce?: LossAccountingInForceView;
  /** the answer to `PATCH /tenants/tenant-a/display-settings` (default: the empty list page of the stub) */
  displaySettings?: { status: number; body: unknown };
}

const ATTRIBUTES: Readonly<Record<string, unknown>> = { a1: ATTRIBUTE, a2: SHARED_ATTRIBUTE, a3: HIDDEN_ATTRIBUTE };

/** Path → body of the world's reads. */
function readBodies(world: AdminWorld): Readonly<Record<string, unknown>> {
  return {
    '/tenants/tenant-a': world.plant ?? PLANT,
    '/loss-accounting': world.inForce ?? IN_FORCE,
    '/loss-accounting/versions': listPage(world.versions ?? VERSIONS),
    '/units': listPage([{ id: UNIT_ID, name: 'HDPE Extruder 1' }]),
    '/products': listPage([{ id: PRODUCT_ID, code: 'A', name: 'HDPE grade A', uom: 't', isActive: true }]),
    '/users/directory': listPage(PEOPLE),
    '/branding': BRANDING,
    '/custom-attribute-definitions': listPage([ATTRIBUTE, HIDDEN_ATTRIBUTE]),
    // the P6 plant rule cards: no version in force and no draft waiting (6.3a: `{ inForce, drafts }`)
    '/policy-versions/current': { inForce: null, drafts: [] },
  };
}

function readReply(path: string, world: AdminWorld): Response | undefined {
  const body = readBodies(world)[path];
  if (body !== undefined) return jsonResponse(200, body);
  const attribute = /^\/custom-attribute-definitions\/(\w+)$/.exec(path)?.[1];
  return attribute ? jsonResponse(200, ATTRIBUTES[attribute]) : undefined;
}

function reply(call: V2Call, world: AdminWorld): Response | undefined {
  const path = call.url.pathname.replace('/api/v2', '');
  if (call.method === 'POST' && path.startsWith('/loss-accounting/versions/')) return jsonResponse(200, { ...PROPOSED, state: 'approved', inForce: true });
  if (call.method === 'POST' && path === '/loss-accounting/versions') return jsonResponse(201, PROPOSED);
  if (call.method === 'PATCH' && path.endsWith('/display-settings') && world.displaySettings) return jsonResponse(world.displaySettings.status, world.displaySettings.body);
  return readReply(path, world);
}

export function stubAdmin(world: AdminWorld = {}): V2Call[] {
  return stubV2Fetch((call) => reply(call, world));
}
