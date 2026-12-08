import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LossTreeQueryDto } from '../pla-reports/pla-reports.dto';
import { BadActorReportQueryDto } from './bad-actor-v2.dto';
import { LossValueReportQueryDto } from './loss-value-v2.dto';
import { ProductFilterQueryDto } from './product-filter.dto';

const WINDOW = {
  from: '2026-11-01T00:00:00.000Z',
  to: '2026-11-02T00:00:00.000Z',
};
const P1 = '11111111-1111-4111-8111-111111111111';
const P2 = '22222222-2222-4222-8222-222222222222';

const errorsOf = (query: Record<string, unknown>) =>
  validateSync(plainToInstance(ProductFilterQueryDto, query), {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).map((e) => e.property);

describe('ProductFilterQueryDto (5.8)', () => {
  it('accepts no product (every product)', () => {
    expect(errorsOf(WINDOW)).toEqual([]);
  });

  it('turns one repeated query value into a list', () => {
    const dto = plainToInstance(ProductFilterQueryDto, {
      ...WINDOW,
      productIds: P1,
    });
    expect(dto.productIds).toEqual([P1]);
    expect(errorsOf({ ...WINDOW, productIds: P1 })).toEqual([]);
  });

  it('accepts several products', () => {
    expect(errorsOf({ ...WINDOW, productIds: [P1, P2] })).toEqual([]);
  });

  it('refuses a product id that is not a UUID', () => {
    expect(errorsOf({ ...WINDOW, productIds: ['grade-a'] })).toEqual([
      'productIds',
    ]);
  });

  it('refuses more than 50 products', () => {
    const many = Array.from({ length: 51 }, () => P1);
    expect(errorsOf({ ...WINDOW, productIds: many })).toEqual(['productIds']);
  });
});

describe('reports that take the product filter (5.8)', () => {
  const valid = (cls: new () => object, query: Record<string, unknown>) =>
    validateSync(plainToInstance(cls, { ...query, productIds: P1 }), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

  it.each([
    ['loss tree', LossTreeQueryDto, WINDOW],
    ['loss value', LossValueReportQueryDto, WINDOW],
    ['bad actors', BadActorReportQueryDto, { month: '2026-11' }],
  ])('%s accepts productIds', (_name, cls, query) => {
    expect(valid(cls, query)).toEqual([]);
  });
});
