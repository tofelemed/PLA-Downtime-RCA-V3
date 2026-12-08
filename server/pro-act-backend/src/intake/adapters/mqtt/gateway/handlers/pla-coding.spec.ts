import { aliasMapOf } from '../codes/alias-map';
import { PlaDeclaredMessage } from '../message-types/pla-declared';
import { plaCodingOf, profileUomsOf, uomCheckOf } from './pla-coding';

const TARGET = { tenantId: 't1', unitId: 'u-ext1', productId: 'p-1' };
const AT = new Date('2026-11-03T02:30:00Z');

/** The unit profile units a PLA message is checked against (06 §3.1). */
describe('profileUomsOf', () => {
  it('a known product also reads the generic profiles of the unit', async () => {
    const query = jest.fn().mockResolvedValue([]);
    await profileUomsOf({ query }, TARGET, AT);
    const [sql] = query.mock.calls[0] as [string];
    expect(sql).toContain('"product_id" = $4 OR "product_id" IS NULL');
  });

  it('a unit with only a generic profile is checked against it', async () => {
    const query = jest
      .fn()
      .mockResolvedValue([{ quantity_uom: 't', product_id: null }]);
    await expect(profileUomsOf({ query }, TARGET, AT)).resolves.toEqual(['t']);
  });

  it('the product profile wins over the generic one when both exist', async () => {
    const query = jest.fn().mockResolvedValue([
      { quantity_uom: 'kg', product_id: null },
      { quantity_uom: 't', product_id: 'p-1' },
    ]);
    await expect(profileUomsOf({ query }, TARGET, AT)).resolves.toEqual(['t']);
  });
});

/** Two source codes aliased to one reason are one reason listed twice (P3-6). */
describe('plaCodingOf', () => {
  it('a split whose codes resolve to the same reason is reason_split_invalid', async () => {
    const codes = {
      reason: jest.fn().mockResolvedValue({
        status: 'resolved',
        id: 'r-mech',
        code: 'MECH-VIBRATION',
      }),
    };
    const message = {
      periodStart: '2026-11-03T02:30:00Z',
      shortfall: { value: 14.6, uom: 't' },
      reasons: [
        { reasonCode: 'VIB', quantity: { value: 7.3, uom: 't' }, share: null },
        {
          reasonCode: 'MECH-VIBRATION',
          quantity: { value: 7.3, uom: 't' },
          share: null,
        },
      ],
    } as unknown as PlaDeclaredMessage;
    const scope = {
      tenantId: 't1',
      connectionId: 'c1',
      aliases: aliasMapOf([]),
    };
    const coding = await plaCodingOf(codes, scope, message);
    expect(coding.columns).toEqual({});
    expect(coding.quarantines.map((entry) => entry.errorCode)).toEqual([
      'reason_split_invalid',
    ]);
  });
});

describe('PLA units compared one way (5.4)', () => {
  it('a profile unit that differs only in case or spaces matches the message', () => {
    expect(uomCheckOf(['T'], ' t ')).toBeNull();
    expect(uomCheckOf(['kg'], 't')).not.toBeNull();
  });

  it('a reason quantity in T against a shortfall in t is read, not refused', async () => {
    const codes = {
      reason: jest.fn().mockResolvedValue({
        status: 'resolved',
        id: 'r-vib',
        code: 'VIB',
      }),
    };
    const message = {
      periodStart: '2026-11-03T02:30:00Z',
      shortfall: { value: 14.6, uom: 't' },
      reasons: [
        { reasonCode: 'VIB', quantity: { value: 14.6, uom: 'T' }, share: null },
      ],
    } as unknown as PlaDeclaredMessage;
    const scope = {
      tenantId: 't1',
      connectionId: 'c1',
      aliases: aliasMapOf([]),
    };
    const coding = await plaCodingOf(codes, scope, message);
    expect(coding.quarantines.map((entry) => entry.errorCode)).not.toContain(
      'reason_split_invalid',
    );
  });
});
