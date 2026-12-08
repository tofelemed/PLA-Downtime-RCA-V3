import { matchReasonCode, ReasonEntry } from './reason-code-match';

const at = new Date('2026-11-03T04:30:00Z');
const entry = (
  code: string,
  patch: Partial<ReasonEntry> = {},
): ReasonEntry => ({
  id: `id-${code}`,
  code,
  name: code,
  effectiveFrom: null,
  effectiveTo: null,
  state: {
    isActive: true,
    effectiveFrom: null,
    effectiveTo: null,
    updatedAt: at,
  },
  hasActiveChild: false,
  ...patch,
});

const LIBRARY = [
  entry('MECH', { hasActiveChild: true }),
  entry('MECH-VIBRATION'),
  entry('MECH-OLD', {
    effectiveTo: new Date('2026-11-01T00:00:00Z'),
    state: {
      isActive: true,
      effectiveFrom: null,
      effectiveTo: new Date('2026-11-01T00:00:00Z'),
      updatedAt: at,
    },
  }),
  entry('MECH-NEW', {
    effectiveFrom: new Date('2026-12-01T00:00:00Z'),
    state: {
      isActive: true,
      effectiveFrom: new Date('2026-12-01T00:00:00Z'),
      effectiveTo: null,
      updatedAt: at,
    },
  }),
];

describe('matchReasonCode (7.6, D-P7-5 gateway)', () => {
  it('a usable leaf resolves', () => {
    expect(matchReasonCode(LIBRARY, 'mech-vibration', at)).toEqual({
      status: 'resolved',
      id: 'id-MECH-VIBRATION',
    });
  });

  it('a retired, a future and a parent code are not usable, each with its reason', () => {
    expect(matchReasonCode(LIBRARY, 'MECH-OLD', at)).toEqual({
      status: 'not_usable',
      reason: 'retired',
      code: 'MECH-OLD',
    });
    expect(matchReasonCode(LIBRARY, 'MECH-NEW', at)).toEqual({
      status: 'not_usable',
      reason: 'not_yet_effective',
      code: 'MECH-NEW',
    });
    expect(matchReasonCode(LIBRARY, 'MECH', at)).toEqual({
      status: 'not_usable',
      reason: 'not_leaf',
      code: 'MECH',
    });
  });

  it('a code the plant does not have stays unresolved', () => {
    expect(matchReasonCode(LIBRARY, 'ELEC', at).status).toBe('unresolved');
  });
});
