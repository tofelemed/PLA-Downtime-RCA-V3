import { DOWNTIME_STOP } from './downtime-stop';
import { MEASUREMENT } from './measurement';
import { GatewayMessageType, GatewayMessageTypeName } from './message-type';
import { PLA_DECLARED } from './pla-declared';

/**
 * The message types of contract 1.0 (06 §1.1) the intake still reads; `gateway_status` (`<prefix>/status`) was
 * dropped (owner decision 12 Dec 2026), so that topic is refused like any unknown one. Topic routing, the schema stage, the envelope and the
 * handlers (which read the typed message with `GATEWAY_MESSAGE_TYPES[type].parse(envelope.provenance.rawPayload)`)
 * all go through this one table; a new type is a new entry here and a new contract version.
 */
export const GATEWAY_MESSAGE_TYPES: Readonly<
  Record<GatewayMessageTypeName, GatewayMessageType<unknown>>
> = {
  pla_declared: PLA_DECLARED,
  downtime_stop: DOWNTIME_STOP,
  measurement: MEASUREMENT,
};
