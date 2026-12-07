import { ValidationFailedException } from '../common/errors/validation-failed.exception';
import { createValidationPipe } from '../common/validation/validation-pipe.factory';
import { CreateExportDto } from './exports/export-v2.dto';
import { ReportExportBodyDto } from './ops-reports/export/report-export.dto';
import { ValuationRateCreateDto } from './profiles/rate-v2.dto';
import { RcaActionV2CreateDto } from './rca/rca-actions-v2.dto';
import { RcaCauseReportQueryDto } from './rca/rca-case-causes-v2.dto';
import { RcaPolicyCreateDto } from './rca-policies/rca-policies-v2.dto';
import { BadActorReportQueryDto } from './reports/bad-actor-v2.dto';
import { RcaPortfolioQueryDto } from './reports/rca-portfolio-v2.dto';

type Metatype = new () => object;

const QUERY_DTOS: ReadonlySet<Metatype> = new Set<Metatype>([
  BadActorReportQueryDto,
  RcaPortfolioQueryDto,
  RcaCauseReportQueryDto,
]);

const PROFILE = '2f1b4a6e-1111-4c3d-8e9f-000000000001';
/** The required fields of a new RCA policy version: the SME D17 pilot triggers. */
const RCA_POLICY_INPUT = {
  durationThresholdSeconds: 7200,
  repeatCount: 3,
  repeatWindowDays: 30,
  autoCreate: 'recommend',
};
/** A PDF of the approved HDPE-TRAIN periods of the Day shift of 1 Nov (02:30Z–14:30Z, F8). */
const PDF_EXPORT = {
  reportType: 'period_summary',
  format: 'pdf',
  revisionSelector: 'published',
  from: '2026-11-01T02:30:00Z',
  to: '2026-11-01T14:30:00Z',
};

/**
 * The fields the global pipe refuses (`[]` for a valid body), as the ValidationPipe of every request
 * parses it: query DTOs as `type: 'query'`, the others as `body`. A refusal is VALIDATION_FAILED, which
 * the ApiExceptionFilter answers with 422 on /api/v2 (400 on v1 only).
 */
async function rejectedFields(
  metatype: Metatype,
  body: Record<string, unknown>,
): Promise<string[]> {
  const type = QUERY_DTOS.has(metatype) ? 'query' : 'body';
  try {
    await createValidationPipe().transform(body, { type, metatype });
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationFailedException);
    return (error as ValidationFailedException).fieldErrors.map(
      (fieldError) => fieldError.field,
    );
  }
  return [];
}

describe('every currency field accepts USD only (owner decision 9)', () => {
  it.each<[Metatype, Record<string, unknown>, string]>([
    [
      RcaActionV2CreateDto,
      {
        title: 'Replace Extruder1 gearbox bearing',
        claimedAvoidedLoss: '25000',
        claimedCurrency: 'IRR',
      },
      'claimedCurrency',
    ],
    [
      RcaPolicyCreateDto,
      { ...RCA_POLICY_INPUT, costThreshold: 10000, costCurrency: 'IRR' },
      'costCurrency',
    ],
    [
      ValuationRateCreateDto,
      {
        profileId: PROFILE,
        basis: 'contribution_margin',
        value: '150',
        currency: 'IRR',
        perUom: 't',
        effectiveFrom: '2026-12-01T02:30:00Z',
      },
      'currency',
    ],
    [BadActorReportQueryDto, { month: '2026-11', currency: 'IRR' }, 'currency'],
    [
      RcaPortfolioQueryDto,
      {
        from: '2026-11-01T02:30:00Z',
        to: '2026-11-15T02:30:00Z',
        currency: 'IRR',
      },
      'currency',
    ],
    [RcaCauseReportQueryDto, { currency: 'IRR' }, 'currency'],
    [CreateExportDto, { ...PDF_EXPORT, currency: 'IRR' }, 'currency'],
    [ReportExportBodyDto, { format: 'pdf', currency: 'IRR' }, 'currency'],
  ])(
    '%p refuses IRR with VALIDATION_FAILED (422 on v2) on that field only; the same body in USD passes',
    async (metatype, body, field) => {
      expect(await rejectedFields(metatype, body)).toEqual([field]);
      expect(
        await rejectedFields(metatype, { ...body, [field]: 'USD' }),
      ).toEqual([]);
    },
  );

  it('an omitted currency passes', async () => {
    expect(
      await rejectedFields(BadActorReportQueryDto, { month: '2026-11' }),
    ).toEqual([]);
  });

  it('a valuation rate names why: "currency must be USD"', async () => {
    const body = {
      profileId: PROFILE,
      basis: 'contribution_margin',
      value: '150',
      currency: 'IRR',
      effectiveFrom: '2026-12-01T02:30:00Z',
    };
    await expect(
      createValidationPipe().transform(body, {
        type: 'body',
        metatype: ValuationRateCreateDto,
      }),
    ).rejects.toMatchObject({ messages: ['currency must be USD'] });
  });
});
