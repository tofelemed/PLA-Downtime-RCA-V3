import type { CodeAliasField, GatewayAlertView, GatewayMessageTypeView, GatewayPointIssueView } from '@/api/v2/types/gateway';

export type GatewayMessageType = GatewayMessageTypeView['messageType'];

/** The four message types of contract 1.0 in words (06 §1.1). */
export const MESSAGE_TYPE_LABELS: Readonly<Record<GatewayMessageType, string>> = {
  pla_declared: 'PLA declaration',
  downtime_stop: 'Downtime stop',
  measurement: 'Measurement batch',
  gateway_status: 'Gateway status',
};

export function messageTypeLabel(type: string): string {
  return (MESSAGE_TYPE_LABELS as Readonly<Record<string, string>>)[type] ?? type.replace(/_/g, ' ');
}

/** How the sample validation reads a message (`bindingStatus` of `POST …/mqtt-preview`). */
const BINDING_STATUS_LABELS: Readonly<Record<string, string>> = {
  pla_declaration: 'Read as a PLA declaration',
  downtime_stop: 'Read as a downtime stop',
  measurement_batch: 'Read as a measurement batch',
  source_health_only: 'Read as gateway health only',
};

export function bindingStatusLabel(status: string | undefined): string {
  if (!status) return '';
  return BINDING_STATUS_LABELS[status] ?? status.replace(/_/g, ' ');
}

export const POINT_ISSUE_LABELS: Readonly<Record<GatewayPointIssueView['issue'], string>> = {
  unmapped: 'No signal bound: samples not stored',
  uom_mismatch: 'Other unit of measure: stored as bad',
};

export const ALERT_KIND_LABELS: Readonly<Record<GatewayAlertView['kind'], string>> = {
  gateway_offline: 'Gateway offline',
  pla_missing: 'PLA missing',
  pla_unconfirmed: 'PLA not confirmed',
};

/** The code fields of contract 1.0 a connection may alias (06 §4.2), in words. */
export const CODE_FIELD_LABELS: Readonly<Record<CodeAliasField, string>> = {
  unit: 'Unit',
  equipment: 'Equipment',
  reason: 'Reason',
  shift: 'Shift',
  product: 'Product',
};
