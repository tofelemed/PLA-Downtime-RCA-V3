import { CanonicalEnvelope } from '../../intake/envelope/canonical-envelope';
import {
  GATEWAY_MESSAGE_TYPE_NAMES,
  GatewayMessageTypeName,
} from '../../intake/adapters/mqtt/gateway/message-types/message-type';

/**
 * How the preview reads each gateway message type (contract 1.0): by the type's own handler, never by a legacy
 * feed's binding. A schema-valid `pla_declared` carries its declared figures by contract, so it is not judged
 * against the PLA feed's figure paths (P3 3.10: the preview no longer warns that it will be quarantined).
 */
export const GATEWAY_BINDING_STATUS: Readonly<
  Record<GatewayMessageTypeName, string>
> = {
  pla_declared: 'pla_declaration',
  downtime_stop: 'downtime_stop',
  measurement: 'measurement_batch',
  gateway_status: 'source_health_only',
};

/** The gateway message type of an envelope (contract 1.0), or null for the legacy profile kinds. */
export function messageTypeOf(
  envelope: CanonicalEnvelope,
): GatewayMessageTypeName | null {
  const type = envelope.sourceControls?.mqtt?.messageType;
  return (GATEWAY_MESSAGE_TYPE_NAMES as readonly unknown[]).includes(type)
    ? (type as GatewayMessageTypeName)
    : null;
}

/** What the gateway decoder identified: the event id (none for status), the revision and the content hash. */
export function gatewayFactsOf(envelope: CanonicalEnvelope) {
  if (messageTypeOf(envelope) === null) return null;
  const controls = envelope.sourceControls?.mqtt ?? {};
  return {
    eventId: typeof controls.eventId === 'string' ? controls.eventId : null,
    revision: envelope.sourceRevision ?? null,
    contentHash:
      typeof controls.contentHash === 'string' ? controls.contentHash : null,
  };
}
