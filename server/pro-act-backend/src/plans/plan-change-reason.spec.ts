import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ValidationFailedException } from '../common/errors/validation-failed.exception';
import { PlanNewVersionDto } from '../v2/plans/plan-v2.dto';
import {
  CHANGE_REASON_REQUIRED,
  laterDraftReason,
  requireChangeReason,
} from './plan-change-reason';

/** The field errors a refusal carries, as the API sends them. */
function fieldErrorsOf(work: () => unknown) {
  try {
    work();
  } catch (error: unknown) {
    if (error instanceof ValidationFailedException) return error.fieldErrors;
    throw error;
  }
  return null;
}

/** class-validator as the global ValidationPipe runs it (whitelist + forbidNonWhitelisted). */
async function errorsOf(body: Record<string, unknown>) {
  const errors = await validate(plainToInstance(PlanNewVersionDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

/**
 * UI review 35.10 (owner D25, 14 Nov): only the form asked for a change reason; the server stored a new version or a
 * later draft without one. The server now refuses both with a field error on `changeReason`, as the form does.
 */
describe('a plan version states why it changes the plan (UI review 35.10, owner D25)', () => {
  it('a reason that is missing, empty or blanks only is refused on changeReason', () => {
    for (const reason of [undefined, null, '', '   \n ']) {
      expect(fieldErrorsOf(() => requireChangeReason(reason))).toEqual([
        {
          field: 'changeReason',
          message: CHANGE_REASON_REQUIRED,
          constraint: 'isNotBlank',
        },
      ]);
    }
    expect(CHANGE_REASON_REQUIRED).toBe('changeReason must not be empty');
  });

  it('a stated reason passes, trimmed', () => {
    expect(requireChangeReason('  more demand ')).toBe('more demand');
  });

  it('a later draft (version 2 and on) needs the reason in force after the save; version 1 does not', () => {
    expect(fieldErrorsOf(() => laterDraftReason(2, null))).not.toBeNull();
    expect(fieldErrorsOf(() => laterDraftReason(3, ' '))).not.toBeNull();
    expect(fieldErrorsOf(() => laterDraftReason(2, 'rebaseline'))).toBeNull();
    expect(fieldErrorsOf(() => laterDraftReason(1, null))).toBeNull();
  });

  it('POST …/versions: the body must carry a reason that is not blank', async () => {
    expect(await errorsOf({})).toEqual(['changeReason']);
    expect(await errorsOf({ changeReason: null })).toEqual(['changeReason']);
    expect(await errorsOf({ changeReason: '  ' })).toEqual(['changeReason']);
    expect(await errorsOf({ changeReason: 'x'.repeat(2001) })).toEqual([
      'changeReason',
    ]);
    expect(
      await errorsOf({ headerTarget: '1200', changeReason: 'more demand' }),
    ).toEqual([]);
  });

  it('POST …/versions: one field error per refusal, in its own words', async () => {
    const messagesOf = async (body: Record<string, unknown>) =>
      (await validate(plainToInstance(PlanNewVersionDto, body))).flatMap(
        (error) => Object.values(error.constraints ?? {}),
      );
    expect(await messagesOf({})).toEqual([CHANGE_REASON_REQUIRED]);
    expect(await messagesOf({ changeReason: ' ' })).toEqual([
      CHANGE_REASON_REQUIRED,
    ]);
    expect(await messagesOf({ changeReason: 'x'.repeat(2001) })).toEqual([
      'changeReason must be shorter than or equal to 2000 characters',
    ]);
  });

  it('POST …/versions: the other content rules still apply, and nothing undeclared passes', async () => {
    expect(
      await errorsOf({ headerTarget: 'a lot', changeReason: 'more demand' }),
    ).toEqual(['headerTarget']);
    expect(await errorsOf({ name: 'x', changeReason: 'more demand' })).toEqual([
      'name',
    ]);
  });
});
