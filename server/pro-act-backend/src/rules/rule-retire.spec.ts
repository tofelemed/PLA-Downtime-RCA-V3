import { retiredColumns } from './rule-retire';

const at = new Date('2026-11-15T08:00:00Z');
const actorId = '00000000-0000-4000-8000-000000000007';

/** UI review 42.5 (fix round 8): the retire dialog asked for a reason that was never stored. */
describe('rule retirement columns (UI review 42.5)', () => {
  it('stores who retired the rule, when and the reason given', () => {
    expect(
      retiredColumns({
        actorId,
        reason: '  Replaced by the stop-length rule ',
        at,
      }),
    ).toEqual({
      state: 'retired',
      retiredAt: at,
      retireReason: 'Replaced by the stop-length rule',
      updatedBy: actorId,
    });
  });

  it('a missing or blank reason is stored as none, never as an empty text', () => {
    expect(retiredColumns({ actorId, at }).retireReason).toBeNull();
    expect(
      retiredColumns({ actorId, reason: '   ', at }).retireReason,
    ).toBeNull();
  });
});
