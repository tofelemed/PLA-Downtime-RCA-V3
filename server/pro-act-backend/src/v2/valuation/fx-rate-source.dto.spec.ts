import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FxRateCreateDto } from './valuation-v2.dto';

const draft = (extra: Record<string, unknown> = {}) =>
  plainToInstance(FxRateCreateDto, {
    rateType: 'economic',
    fromCurrency: 'USD',
    toCurrency: 'IRR',
    rate: '600000',
    effectiveFrom: '2026-11-01T00:00:00Z',
    ...extra,
  });

const failedFields = async (dto: FxRateCreateDto) =>
  (await validate(dto)).map((error) => error.property);

describe('exchange-rate source (owner D24, page 55 Ask 55.3)', () => {
  it('a new draft needs its source', async () => {
    expect(await failedFields(draft())).toContain('source');
    expect(await failedFields(draft({ source: '' }))).toContain('source');
    expect(await failedFields(draft({ source: '   ' }))).toContain('source');
  });

  it('a named source passes', async () => {
    expect(
      await failedFields(draft({ source: 'Central bank fixing, 1 Nov 2026' })),
    ).not.toContain('source');
  });
});
