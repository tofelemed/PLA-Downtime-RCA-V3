import { productIdByCode } from './product-evidence.loader';

/** P5 review M8: a delivered product code maps to one product, never by row order. */
describe('productIdByCode', () => {
  it("the plant's own product wins over an enabled organisation grade with the same code, in either row order", () => {
    const own = { id: 'b-own', code: 'HD5218', own: true };
    const org = { id: 'a-org', code: 'HD5218', own: false };
    expect(productIdByCode([own, org]).get('HD5218')).toBe('b-own');
    expect(productIdByCode([org, own]).get('HD5218')).toBe('b-own');
  });

  it('between two of the same kind the lower id wins; distinct codes map apart', () => {
    const rows = [
      { id: 'p-2', code: 'X', own: false },
      { id: 'p-1', code: 'X', own: false },
      { id: 'p-3', code: 'Y', own: true },
    ];
    const map = productIdByCode(rows);
    expect(map.get('X')).toBe('p-1');
    expect(map.get('Y')).toBe('p-3');
  });
});
