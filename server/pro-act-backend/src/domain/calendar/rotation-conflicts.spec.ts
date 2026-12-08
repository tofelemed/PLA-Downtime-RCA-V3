import { CrewRotationInput } from './crew-rotation';
import {
  rotationClashes,
  rotationOnlyShortened,
  rotationStarted,
} from './rotation-conflicts';

const CYCLE = ['Day', 'Day', 'Night', 'Night', null, null, null, null];

/** HDPE crews (P4 4.11a): one 8-day cycle, anchors 1, 3, 5, 7 Nov; each rotation starts on its anchor, no end. */
const HDPE_ROTATIONS: CrewRotationInput[] = [
  ['crew-a', '2026-11-01'],
  ['crew-b', '2026-11-03'],
  ['crew-c', '2026-11-05'],
  ['crew-d', '2026-11-07'],
].map(([crewId, anchorDate]) => ({
  crewId,
  pattern: { anchorDate, cycle: CYCLE },
  effectiveFrom: anchorDate,
  effectiveTo: null,
}));

describe('rotationClashes (7.2b, T10)', () => {
  it('the four HDPE rotations never clash (guard against an over-strict check)', () => {
    const [a, b, c, d] = HDPE_ROTATIONS;
    expect([
      rotationClashes(a, b),
      rotationClashes(a, c),
      rotationClashes(a, d),
      rotationClashes(b, d),
      rotationClashes(b, c),
      rotationClashes(c, d),
    ]).toEqual([[], [], [], [], [], []]);
  });

  it("a crew E on crew A's anchor clashes on 1 Nov Day first", () => {
    expect(
      rotationClashes(HDPE_ROTATIONS[0], {
        ...HDPE_ROTATIONS[0],
        crewId: 'crew-e',
      })[0],
    ).toEqual({ localDate: '2026-11-01', shiftName: 'Day' });
  });

  it('lists the clashes of one shared cycle (8 days hold them all)', () => {
    const e = { ...HDPE_ROTATIONS[0], crewId: 'crew-e' };
    expect(rotationClashes(HDPE_ROTATIONS[0], e)).toEqual([
      { localDate: '2026-11-01', shiftName: 'Day' },
      { localDate: '2026-11-02', shiftName: 'Day' },
      { localDate: '2026-11-03', shiftName: 'Night' },
      { localDate: '2026-11-04', shiftName: 'Night' },
    ]);
  });

  it('returns the first 5 clashes only', () => {
    const daily = (crewId: string, cycle: string[]): CrewRotationInput => ({
      crewId,
      pattern: { anchorDate: '2026-11-01', cycle },
      effectiveFrom: '2026-11-01',
      effectiveTo: null,
    });
    const clashes = rotationClashes(
      daily('x', ['Day', 'Day', 'Day', 'Day', 'Day', 'Day', 'Day']),
      daily('y', ['Day']),
    );
    expect(clashes.map((c) => c.localDate)).toEqual([
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
    ]);
  });

  it('rotations that never overlap in dates do not clash', () => {
    expect(
      rotationClashes(
        { ...HDPE_ROTATIONS[0], effectiveTo: '2026-11-05' },
        {
          ...HDPE_ROTATIONS[0],
          crewId: 'crew-e',
          effectiveFrom: '2026-11-05',
        },
      ),
    ).toEqual([]);
  });

  it("crew E with crew A's pattern from 9 Nov clashes first on 9 Nov Day (A is off 5–8 Nov)", () => {
    expect(
      rotationClashes(HDPE_ROTATIONS[0], {
        ...HDPE_ROTATIONS[0],
        crewId: 'crew-e',
        effectiveFrom: '2026-11-09',
      })[0],
    ).toEqual({ localDate: '2026-11-09', shiftName: 'Day' });
  });

  it('checks lcm(cycle lengths) days: a 3-day and a 4-day cycle meet on day 12 only', () => {
    const three: CrewRotationInput = {
      crewId: 'x',
      pattern: { anchorDate: '2026-11-01', cycle: [null, null, 'Day'] },
      effectiveFrom: '2026-11-01',
      effectiveTo: null,
    };
    const four: CrewRotationInput = {
      crewId: 'y',
      pattern: { anchorDate: '2026-11-01', cycle: [null, null, null, 'Day'] },
      effectiveFrom: '2026-11-01',
      effectiveTo: null,
    };
    expect(rotationClashes(three, four)).toEqual([
      { localDate: '2026-11-12', shiftName: 'Day' },
    ]);
    expect(rotationClashes(three, four, 11)).toEqual([]);
  });
});

describe('rotationStarted', () => {
  it('a rotation has started once its first date is the operational date today or earlier', () => {
    expect(rotationStarted('2026-11-03', '2026-11-03')).toBe(true);
    expect(rotationStarted('2026-11-01', '2026-11-03')).toBe(true);
    expect(rotationStarted('2026-11-04', '2026-11-03')).toBe(false);
  });

  it('nothing has started before the plant has a production day', () => {
    expect(rotationStarted('2026-11-01', null)).toBe(false);
  });
});

describe('rotationOnlyShortened (an end date is never refused for clashes the rotation already had)', () => {
  const [open] = HDPE_ROTATIONS;
  const ending = (effectiveTo: string | null): CrewRotationInput => ({
    ...open,
    effectiveTo,
  });

  it('ending an open rotation, or moving its end earlier, keeps a subset of its dates', () => {
    expect(rotationOnlyShortened(open, ending('2026-12-09'))).toBe(true);
    expect(
      rotationOnlyShortened(ending('2026-12-20'), ending('2026-12-09')),
    ).toBe(true);
    expect(
      rotationOnlyShortened(ending('2026-12-09'), ending('2026-12-09')),
    ).toBe(true);
  });

  it('a later end, no end, another start or another pattern can add dates', () => {
    expect(
      rotationOnlyShortened(ending('2026-12-09'), ending('2026-12-20')),
    ).toBe(false);
    expect(rotationOnlyShortened(ending('2026-12-09'), open)).toBe(false);
    expect(
      rotationOnlyShortened(open, {
        ...ending('2026-12-09'),
        effectiveFrom: '2026-10-30',
      }),
    ).toBe(false);
    expect(
      rotationOnlyShortened(open, {
        ...ending('2026-12-09'),
        pattern: { anchorDate: '2026-11-02', cycle: CYCLE },
      }),
    ).toBe(false);
  });
});
