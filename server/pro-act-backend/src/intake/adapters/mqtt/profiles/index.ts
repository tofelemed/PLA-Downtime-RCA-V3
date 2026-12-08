import { DecodeInput, DecodeResult, ProfileDecoder } from '../decode-result';
import { PayloadProfileKind } from '../payload-profile';
import { gatewayDecoder } from '../gateway/gateway.decoder';

/**
 * Profile registry (design §3 "profile_type + ProfileRegistry"): decoders are code, keyed by
 * `payloadProfile.kind`; per-connection behaviour is the profile block. Only the contract 1.0 gateway is left
 * (P8 8.1c); a new payload shape is a new decoder here, never a transport change.
 */
export const PROFILE_DECODERS: Record<PayloadProfileKind, ProfileDecoder> = {
  gateway: gatewayDecoder,
};

/** Decodes one packet of a connection with its profile's decoder. */
export function decodeMqttMessage(input: DecodeInput): DecodeResult {
  return PROFILE_DECODERS[input.connection.config.payloadProfile.kind].decode(
    input,
  );
}
