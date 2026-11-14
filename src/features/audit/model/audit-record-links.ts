import { AUDIT_ENTITY_LABELS, labelOf } from '@/features/ux-kit/labels';

/** A record's own page, named by its record type ("Task", "Investigation"). */
export interface AuditRecordLink {
  to: string;
  label: string;
}

/**
 * The record types the server audits that have a page of their own (page 63 Ask 63.1, owner D24), each through its
 * existing route; a type outside this table (a session, an access grant, a code, a setting) stays text.
 */
const RECORD_PAGES: Readonly<Record<string, (id: string) => string>> = {
  RCA: (id) => `/rca/${id}`,
  ProductionPlan: (id) => `/planning/plans/${id}`,
  ProductionEvent: (id) => `/events/${id}`,
  Task: (id) => `/tasks/${id}`,
  User: (id) => `/users/${id}`,
  Unit: (id) => `/master-data/units/${id}`,
  Asset: (id) => `/master-data/assets/${id}`,
  Product: (id) => `/master-data/products/${id}`,
  RCATemplate: (id) => `/master-data/rca/templates/${id}`,
  CustomAttributeDefinition: (id) => `/admin/attributes/${id}`,
  Tenant: (id) => `/setup/plants/${id}/edit`,
  Organization: (id) => `/setup/plants/organizations/${id}/edit`,
};

/**
 * The page of an entry's record, or null: a type without a page, an entry without a record id, or a page the reader's
 * roles cannot open (`canReach`, the route gates' answer). The link is named by the record type; the id never shows.
 */
export function auditRecordLink(entityType: string, entityId: string | null | undefined, canReach: (to: string) => boolean): AuditRecordLink | null {
  const page = RECORD_PAGES[entityType];
  if (!page || !entityId || entityId === 'unknown') return null;
  const to = page(encodeURIComponent(entityId));
  return canReach(to) ? { to, label: labelOf(AUDIT_ENTITY_LABELS, entityType) } : null;
}
