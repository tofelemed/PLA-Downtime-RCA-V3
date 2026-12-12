import { DOWNTIME_STOP } from './downtime-stop';
import { GatewayMessageType, GatewayMessageTypeName } from './message-type';
import { PLA_DECLARED } from './pla-declared';

/**
 * The message types the intake reads: the flat `pla` and `downtime` messages of `docs/MQTT_PAYLOADS_FOR_OT.md`.
 * `status` (heartbeat) and `measurement` (tag samples) were dropped (owner decision 12 Dec 2026), so those topics
 * are refused like any unknown one. Topic routing, the envelope and the handlers (which read the typed message with
 * `GATEWAY_MESSAGE_TYPES[type].parse(envelope.provenance.rawPayload)`) all go through this one table.
 */
export const GATEWAY_MESSAGE_TYPES: Readonly<
  Record<GatewayMessageTypeName, GatewayMessageType<unknown>>
> = {
  pla_declared: PLA_DECLARED,
  downtime_stop: DOWNTIME_STOP,
};
