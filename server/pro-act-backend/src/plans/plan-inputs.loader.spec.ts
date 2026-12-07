import { Repository } from 'typeorm';
import { CalendarService } from '../calendar/calendar.service';
import { ProductionProfile } from '../profiles/entities/production-profile.entity';
import { ProfileResolutionService } from '../profiles/profile-resolution.service';
import { PlanProductSlice } from './entities/plan-product-slice.entity';
import { PlanInputsLoader } from './plan-inputs.loader';

const WINDOW = {
  from: new Date('2026-12-01T00:00:00Z'),
  to: new Date('2026-12-08T00:00:00Z'),
};

function profile(id: string, capacityModel: string): ProductionProfile {
  return {
    id,
    version: 1,
    effectiveFrom: new Date('2026-11-01T00:00:00Z'),
    effectiveTo: null,
    capacityModel,
  } as unknown as ProductionProfile;
}

const PROFILES: Record<string, ProductionProfile[]> = {
  'product-a': [profile('pa', 'single_stream')],
  'product-b': [
    profile('pb1', 'independent_streams'),
    profile('pb2', 'independent_streams'),
  ],
  'product-c': [
    profile('pc1', 'independent_streams'),
    profile('pc2', 'shared_capacity'),
  ],
  'product-d': [],
};

const slice = (productId: string) =>
  ({
    id: `slice-${productId}`,
    productId,
    profileId: null,
  }) as PlanProductSlice;

function loaderCounting(calls: { profiles: number }): PlanInputsLoader {
  const createQueryBuilder = () => {
    let productId = '';
    const qb = {
      where: (_sql: string, params: { productId: string }) => {
        productId = params.productId;
        return qb;
      },
      andWhere: () => qb,
      getMany: () => {
        calls.profiles += 1;
        return Promise.resolve(PROFILES[productId]);
      },
    };
    return qb;
  };
  return new PlanInputsLoader(
    {} as CalendarService,
    { createQueryBuilder } as unknown as Repository<ProductionProfile>,
    {
      approvedRates: () => Promise.resolve([]),
    } as unknown as ProfileResolutionService,
  );
}

describe('PlanInputsLoader.sliceInputs (D-P6-5)', () => {
  it('reads the approved profiles once per slice for both the rates and the capacity models', async () => {
    const calls = { profiles: 0 };
    const slices = ['product-a', 'product-b', 'product-c', 'product-d'].map(
      slice,
    );

    const { capacityModels } = await loaderCounting(calls).sliceInputs(
      'tenant-1',
      'unit-1',
      slices,
      WINDOW,
    );

    expect(calls.profiles).toBe(4);
    expect(Object.fromEntries(capacityModels)).toEqual({
      'product-a': 'single_stream',
      'product-b': 'independent_streams',
      'product-c': 'single_stream',
    });
  });
});
