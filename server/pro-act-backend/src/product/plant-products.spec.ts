import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  assertPlantProduct,
  isPlantProduct,
  plantProductIds,
} from './plant-products';

const TENANT = '11111111-1111-1111-1111-111111111111';

function managerReturning(rows: unknown[]): {
  manager: EntityManager;
  query: jest.Mock;
} {
  const query = jest.fn().mockResolvedValue(rows);
  return { manager: { query } as unknown as EntityManager, query };
}

async function errorOf(work: Promise<void>): Promise<unknown> {
  return work.then(
    () => null,
    (error: unknown) => error,
  );
}

describe('plant products (5.3a, F1: plants enable the organisation grades they make)', () => {
  it("plantProductIds is the plant's own products plus its enabled organisation products", async () => {
    const { manager, query } = managerReturning([
      { id: 'p1' },
      { id: 'org-1' },
    ]);
    await expect(plantProductIds(manager, TENANT)).resolves.toEqual(
      new Set(['p1', 'org-1']),
    );
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('"plant_products"');
    expect(params).toEqual([TENANT]);
  });

  it('isPlantProduct: a plant product always, an organisation product only when enabled', () => {
    const enabled = new Set(['org-1']);
    expect(isPlantProduct({ tenantId: TENANT }, enabled, 'p1')).toBe(true);
    expect(isPlantProduct({ tenantId: null }, enabled, 'org-1')).toBe(true);
    expect(isPlantProduct({ tenantId: null }, enabled, 'org-2')).toBe(false);
  });

  it("assertPlantProduct accepts the plant's own product and an enabled organisation grade", async () => {
    for (const row of [
      { tenant_id: TENANT, enabled: false },
      { tenant_id: null, enabled: true },
    ]) {
      const { manager } = managerReturning([row]);
      await expect(
        assertPlantProduct(manager, TENANT, 'product-1'),
      ).resolves.toBeUndefined();
    }
  });

  it('an organisation grade the plant has not enabled is 422 PRODUCT_NOT_ENABLED with details.productId', async () => {
    const { manager } = managerReturning([{ tenant_id: null, enabled: false }]);
    const error = await errorOf(assertPlantProduct(manager, TENANT, 'org-2'));
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'PRODUCT_NOT_ENABLED',
        details: { productId: 'org-2' },
      },
    );
  });

  it('an unknown or foreign product stays 422 INVALID_REFERENCE on the named field', async () => {
    const { manager } = managerReturning([]);
    const error = await errorOf(
      assertPlantProduct(manager, TENANT, 'nope', 'slices[0].productId'),
    );
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'INVALID_REFERENCE',
        message: 'slices[0].productId is not a product of the tenant',
      },
    );
  });
});
