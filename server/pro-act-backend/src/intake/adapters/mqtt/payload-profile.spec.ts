import { HDPE_GATEWAY_PROFILE } from '../../../../test/fixtures/mqtt/gateway';
import {
  PAYLOAD_PROFILE_KINDS,
  removedProfileKindOf,
  validatePayloadProfile,
} from './payload-profile';

describe('payload profile kinds (P8 8.1c)', () => {
  it('only the gateway kind is valid; a removed kind is named in the problem', () => {
    expect(PAYLOAD_PROFILE_KINDS).toEqual(['gateway']);
    expect(validatePayloadProfile({ kind: 'feeds', feeds: [] }, [])).toEqual([
      'payloadProfile.kind: PROFILE_KIND_REMOVED (feeds)',
    ]);
    expect(
      validatePayloadProfile(HDPE_GATEWAY_PROFILE, ['proact/marun/hdpe/#']),
    ).toEqual([]);
  });

  it('every other stored or sent kind is removed; a profile without a kind is not a removed one', () => {
    for (const kind of ['availability', 'contract_v1', 'state']) {
      expect(removedProfileKindOf({ kind })).toBe(kind);
      expect(validatePayloadProfile({ kind }, [])).toEqual([
        `payloadProfile.kind: PROFILE_KIND_REMOVED (${kind})`,
      ]);
    }
    expect(removedProfileKindOf(HDPE_GATEWAY_PROFILE)).toBeNull();
    expect(removedProfileKindOf({})).toBeNull();
    expect(validatePayloadProfile({}, [])).toEqual([
      'payloadProfile.kind: must be gateway',
    ]);
    expect(validatePayloadProfile(null, [])).toEqual([
      'payloadProfile: required object',
    ]);
  });
});
