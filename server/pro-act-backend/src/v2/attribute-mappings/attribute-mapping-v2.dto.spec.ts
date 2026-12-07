import { ValidationFailedException } from '../../common/errors/validation-failed.exception';
import { createValidationPipe } from '../../common/validation/validation-pipe.factory';
import { AttributeMappingV2CreateDto } from './attribute-mapping-v2.dto';

const pipe = createValidationPipe();
const parse = (body: Record<string, unknown>) =>
  pipe.transform(body, {
    type: 'body',
    metatype: AttributeMappingV2CreateDto,
  }) as Promise<AttributeMappingV2CreateDto>;

/** POST /v2/attribute-mappings: an optional event type from the catalog (P3 fix wave, unknown_template recovery). */
describe('AttributeMappingV2CreateDto.eventType', () => {
  const body = { templateName: 'V1 Loss', fieldRules: [] };

  it('accepts a catalog event type, or none', async () => {
    await expect(
      parse({ ...body, eventType: 'ProductionLoss' }),
    ).resolves.toMatchObject({ eventType: 'ProductionLoss' });
    expect((await parse(body)).eventType).toBeUndefined();
  });

  it('refuses an event type the catalog does not have', async () => {
    await expect(
      parse({ ...body, eventType: 'Downtime' }),
    ).rejects.toBeInstanceOf(ValidationFailedException);
  });
});
