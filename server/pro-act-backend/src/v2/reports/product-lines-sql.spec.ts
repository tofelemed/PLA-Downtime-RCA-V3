import {
  lineFilterBasisOf,
  lineProductScope,
  productFilterBasisOf,
  productLines,
  PRODUCT_SELECTION,
} from './product-lines-sql';

describe('productLines (5.8, F11)', () => {
  it('keeps a line whose own slice ran a selected product', () => {
    const sql = productLines('a');
    expect(sql).toContain(`ps."id" = a."slice_id"`);
    expect(sql).toContain(
      `ps."product_id"::text IN (SELECT jsonb_array_elements_text(${PRODUCT_SELECTION}))`,
    );
  });

  it('keeps every line when the selection names no product', () => {
    expect(productLines('r')).toMatch(
      /^\(NOT \(\$5::jsonb \? 'lineProductIds'\) OR EXISTS/,
    );
  });

  it('reads the line slice as stored, superseded or not (an approved line keeps its slice)', () => {
    expect(productLines('a')).not.toContain('superseded_at');
  });

  it('names the alias it is given', () => {
    expect(productLines('t')).toContain(`t."slice_id"`);
    expect(productLines('t')).not.toContain(`a."slice_id"`);
  });
});

describe('productFilterBasisOf (5.8, downtime note)', () => {
  it('says period when a product filters the periods', () => {
    expect(productFilterBasisOf({ selection: { productIds: ['p1'] } })).toBe(
      'period',
    );
  });

  it('is null without a product filter', () => {
    expect(productFilterBasisOf({})).toBeNull();
    expect(
      productFilterBasisOf({ selection: { shiftNames: ['Night'] } }),
    ).toBeNull();
    expect(productFilterBasisOf({ selection: { productIds: [] } })).toBeNull();
  });
});

describe('lineProductScope (5.8, T8.2)', () => {
  it('moves the product filter from the periods to the lines', () => {
    const scope = lineProductScope({
      unitIds: ['u1'],
      selection: { productIds: ['p1'], shiftNames: ['Night'] },
    });
    expect(scope).toEqual({
      unitIds: ['u1'],
      selection: { lineProductIds: ['p1'], shiftNames: ['Night'] },
    });
  });

  it('leaves a scope without a product filter as it is', () => {
    const scope = { unitIds: ['u1'], selection: { crewIds: ['c1'] } };
    expect(lineProductScope(scope)).toBe(scope);
    const bare: { unitIds: string[]; selection?: { productIds?: string[] } } = {
      unitIds: ['u1'],
    };
    expect(lineProductScope(bare)).toBe(bare);
  });

  it('P5 review I2: a line report under a product filter says its period counts are the whole window', () => {
    expect(
      lineFilterBasisOf(
        lineProductScope({
          unitIds: ['u1'],
          selection: { productIds: ['p1'] },
        }),
      ),
    ).toBe('lines');
    expect(lineFilterBasisOf({ selection: { crewIds: ['c1'] } })).toBeNull();
    expect(lineFilterBasisOf({})).toBeNull();
  });
});
