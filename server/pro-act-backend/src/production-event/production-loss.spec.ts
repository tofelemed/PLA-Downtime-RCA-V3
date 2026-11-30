import { UnprocessableEntityException } from '@nestjs/common';
import { ValidationFailedException } from '../common/errors/validation-failed.exception';
import { createValidationPipe } from '../common/validation/validation-pipe.factory';
import { DeclaredFigures } from '../domain/events/declared-figures';
import { DeclaredFiguresDto } from '../v2/production-events/declared-figures.dto';
import {
  assertProductionLossValid,
  resolveLossColumns,
} from './production-loss';

const figures = (shortfall: number): DeclaredFigures => ({
  planned: 100,
  actual: 100 - shortfall,
  shortfall,
  uom: 't',
  measurementQuality: null,
  weigherFault: null,
  qualityNote: null,
  sourceStatus: 'CONFIRMED',
  plan: null,
  piSource: null,
});

const END = new Date('2027-03-02T02:30:00Z');

describe('the declared figures DTO', () => {
  // the Event Hub PATCH sends the figures the view returned, with the gateway's weigher fault and note (P3 3.3b)
  it('accepts the figures as the view returns them', async () => {
    const view = {
      ...figures(12.8),
      measurementQuality: 'SUBSTITUTED',
      weigherFault: true,
      qualityNote: 'actual = bagged t + silo change',
    };
    await expect(
      createValidationPipe().transform(view, {
        type: 'body',
        metatype: DeclaredFiguresDto,
      }),
    ).resolves.toMatchObject({ weigherFault: true });
  });

  it('refuses a weigher fault that is not a boolean and a note above 500 characters', async () => {
    for (const wrong of [
      { weigherFault: 'yes' },
      { qualityNote: 'x'.repeat(501) },
    ]) {
      const parse = createValidationPipe().transform(
        { shortfall: 1, ...wrong },
        { type: 'body', metatype: DeclaredFiguresDto },
      );
      await expect(parse).rejects.toBeInstanceOf(ValidationFailedException);
    }
  });
});

describe('a negative declared shortfall', () => {
  it('is refused by the DTO (Min 0)', async () => {
    const parse = createValidationPipe().transform(
      { planned: 100, actual: 110, shortfall: -10 },
      { type: 'body', metatype: DeclaredFiguresDto },
    );
    await expect(parse).rejects.toBeInstanceOf(ValidationFailedException);
  });

  it('is refused by the write model whatever path wrote it (422)', () => {
    const write = () =>
      assertProductionLossValid({
        endTime: END,
        columns: { quantity: -10, declaredFigures: figures(-10) },
      });
    expect(write).toThrow(UnprocessableEntityException);
    try {
      write();
    } catch (error) {
      expect(
        (error as UnprocessableEntityException).getResponse(),
      ).toMatchObject({ code: 'VALIDATION_FAILED' });
    }
  });

  it('a shortfall of 0 or more passes', () => {
    expect(() =>
      assertProductionLossValid({
        endTime: END,
        columns: { quantity: 0, declaredFigures: figures(0) },
      }),
    ).not.toThrow();
  });

  it('is stored with quantity 0 (P3-7: overproduction is kept, never a loss)', () => {
    expect(resolveLossColumns({ declaredFigures: figures(-4) })).toEqual({
      quantity: 0,
      declaredFigures: figures(-4),
    });
    expect(
      resolveLossColumns({ quantity: '0', declaredFigures: figures(-4) })
        .quantity,
    ).toBe(0);
    expect(() =>
      assertProductionLossValid({
        endTime: END,
        columns: { quantity: 0, declaredFigures: figures(-4) },
      }),
    ).not.toThrow();
  });

  it('a stated quantity other than 0 for a negative shortfall is 422', () => {
    expect(() =>
      resolveLossColumns({ quantity: -4, declaredFigures: figures(-4) }),
    ).toThrow(UnprocessableEntityException);
  });
});
