import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RcaActionV2CreateDto } from '../../../src/v2/rca/rca-actions-v2.dto';
import {
  FiveWhyV2Dto,
  FmeaV2Dto,
} from '../../../src/v2/rca/rca-analyses-v2.dto';
import { RcaCaseV2CreateDto } from '../../../src/v2/rca/rca-cases-v2.dto';
import { INVESTIGATIONS } from './investigations';
import {
  actionBody,
  actionOwner,
  caseBody,
  fiveWhyBody,
  fmeaBody,
  isGateRefusal,
} from './week-rca-gates';

const UUID = '00000000-0000-4000-8000-000000000001';

function errors(dto: new () => object, body: unknown): string[] {
  const instance = plainToInstance(dto, body);
  return validateSync(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).map((e) => e.property);
}

describe('test-weeks investigation gate data (P4 review #8)', () => {
  it('every body the seeder sends passes its DTO (whitelist + forbidNonWhitelisted)', () => {
    for (const spec of INVESTIGATIONS) {
      const refs = { unitId: UUID, assetId: UUID, leadId: UUID };
      expect(errors(RcaCaseV2CreateDto, caseBody(spec, refs))).toEqual([]);
      const fiveWhy = fiveWhyBody(spec);
      if (fiveWhy) expect(errors(FiveWhyV2Dto, fiveWhy)).toEqual([]);
      if (spec.fmea) expect(errors(FmeaV2Dto, fmeaBody(spec.fmea))).toEqual([]);
      for (const action of spec.actions)
        expect(errors(RcaActionV2CreateDto, actionBody(action, UUID))).toEqual(
          [],
        );
    }
  });

  it('A carries what closing needs and B what Monitoring needs', () => {
    const [a, b] = INVESTIGATIONS;
    expect(a.target).toBe('Closed');
    expect(a.fiveWhy?.length).toBeGreaterThan(0);
    expect(a.residualRisk).toBeTruthy();
    expect(a.actions.every((action) => action.done)).toBe(true);
    a.actions.forEach((action) =>
      expect(Date.parse(action.done?.verifyTo ?? '')).toBeLessThan(
        Date.parse('2026-12-01T00:00:00Z'),
      ),
    );
    expect(b.target).toBe('Monitoring');
    expect(b.fiveWhy?.length).toBeGreaterThan(0);
    expect(b.fmea).not.toBeNull();
  });

  it('only the gate refusals are swallowed; INVALID_TRANSITION is a path bug', () => {
    expect(isGateRefusal(422, 'INVESTIGATION_BLOCKED')).toBe(true);
    expect(isGateRefusal(422, 'CLOSE_BLOCKED')).toBe(true);
    expect(isGateRefusal(422, 'INVALID_TRANSITION')).toBe(false);
    expect(isGateRefusal(403, 'SEPARATION_OF_DUTIES')).toBe(false);
    expect(isGateRefusal(422, null)).toBe(false);
  });
});

describe('test-weeks action owners (4.11b)', () => {
  it('a finished action is owned by someone other than farid, who marks it done (SEPARATION_OF_DUTIES)', () => {
    for (const spec of INVESTIGATIONS)
      for (const action of spec.actions)
        expect(actionOwner(action)).toBe(action.done ? 'leila' : 'farid');
  });
});
