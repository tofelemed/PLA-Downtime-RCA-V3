import {
  HDPE_PLANNED_PER_DAY_T,
  HDPE_PLANNED_PER_SHIFT_T,
  HDPE_RATE_T_PER_H,
} from '../../../test/fixtures/time/hdpe-clock';
import { REASONS } from '../train-catalog-codes';
import { LINE_REASONS } from '../train-catalog-line';
import { INVESTIGATIONS } from './investigations';
import {
  IDENTITY_GAP,
  minutesIn,
  PlaFigures,
  plaFigures,
  ScheduledStop,
  ShiftName,
  shiftsOf,
  SPEED_LOSS_PER_SHIFT_T,
  starvedMinutes,
  STOPS,
  TEST_DAYS,
  TRANSITION_OFFGRADE,
  WEIGHER_FAULT_DAYS,
  windowOf,
} from './schedule';

const round3 = (value: number) => Math.round(value * 1000) / 1000;
const isoMinute = (ms: number) =>
  `${new Date(ms).toISOString().slice(0, 16)}:00Z`;

/** P4 4.11a's Extruder1 "No powder feed" twins as its schedule.ts published them: the upstream stop's start and length. */
const P4_TWINS: readonly ScheduledStop[] = (
  [
    ['CMP-1', '2026-11-02T16:20', 46],
    ['DRY-1', '2026-11-04T17:50', 38],
    ['CMP-2', '2026-11-07T18:25', 52],
    ['R1-1', '2026-11-08T08:30', 64],
    ['R2-1', '2026-11-09T15:40', 28],
    ['DRY-2', '2026-11-11T23:00', 41],
  ] as const
).map(([key, start, minutes]) => {
  const from = Date.parse(`${start}:00Z`);
  return {
    key: `${key}-FEED`,
    unitCode: 'Extruder1',
    equipmentCode: null,
    start: isoMinute(from),
    end: isoMinute(from + minutes * 60_000),
    reasonCode: 'FEED-STARVED',
    via: 'gateway',
  };
});

/** P4's stop list: each twin right after its upstream stop. */
const P4_STOPS: readonly ScheduledStop[] = STOPS.flatMap((s) => [
  s,
  ...P4_TWINS.filter((t) => t.key === `${s.key}-FEED`),
]);

/** P4's loss reasons: Extruder1 stop minutes (twins included) by reason, then speed loss and transition off-grade. */
function legacyReasons(date: string, shift: ShiftName | null) {
  const byReason = new Map<string, number>();
  for (const s of P4_STOPS.filter((e) => e.unitCode === 'Extruder1')) {
    const minutes = minutesIn(s, windowOf(date, shift));
    const code = s.reasonCode ?? '';
    if (minutes > 0) byReason.set(code, (byReason.get(code) ?? 0) + minutes);
  }
  const reasons: PlaFigures['reasons'] = [];
  let uncoded = 0;
  for (const [code, minutes] of byReason) {
    const quantity = round3((minutes * HDPE_RATE_T_PER_H) / 60);
    if (code) reasons.push({ reasonCode: code, quantity });
    else uncoded += quantity;
  }
  const speed = shift ? SPEED_LOSS_PER_SHIFT_T : 2 * SPEED_LOSS_PER_SHIFT_T;
  reasons.push({ reasonCode: 'SPEED-LOSS', quantity: speed });
  const { date: tDate, shift: tShift, quantity } = TRANSITION_OFFGRADE;
  if (tDate === date && (shift ?? 'Day') === tShift)
    reasons.push({ reasonCode: 'QUALITY-DOWNGRADE', quantity });
  return { reasons, uncoded };
}

/** The P4 4.11a formula of plaFigures over P4's stops (with the twins). */
function legacyPlaFigures(date: string, shift: ShiftName | null): PlaFigures {
  const planned = shift ? HDPE_PLANNED_PER_SHIFT_T : HDPE_PLANNED_PER_DAY_T;
  const { reasons, uncoded } = legacyReasons(date, shift);
  const shortfall = round3(
    reasons.reduce((sum, r) => sum + r.quantity, uncoded),
  );
  const gap =
    IDENTITY_GAP.date === date && IDENTITY_GAP.shift === shift
      ? IDENTITY_GAP.quantity
      : 0;
  return {
    planned,
    actual: round3(planned - shortfall - gap),
    shortfall,
    reasons,
  };
}

describe('test-weeks schedule (P4 4.11a)', () => {
  it('every shift plans 336 t and every day 672 t; shortfall = planned − actual except 10 Nov Night (4 t gap)', () => {
    for (const date of TEST_DAYS)
      for (const shift of WEIGHER_FAULT_DAYS.includes(date)
        ? [null]
        : (['Day', 'Night'] as const)) {
        const f = plaFigures(date, shift);
        expect(f.planned).toBe(
          shift ? HDPE_PLANNED_PER_SHIFT_T : HDPE_PLANNED_PER_DAY_T,
        );
        expect(Math.abs(f.planned - f.actual - f.shortfall)).toBeCloseTo(
          date === '2026-11-10' && shift === 'Night' ? 4 : 0,
          6,
        );
      }
  });

  it('every reason leila codes has an OEE component, so no declared share is unaccounted_classified (4.11b; transition off-grade = quality, DECISIONS 2026-10-14)', () => {
    const components = new Map(
      [...REASONS, ...LINE_REASONS].map((r) => [r.code, r.oee ?? null]),
    );
    const without = TEST_DAYS.flatMap((date) =>
      shiftsOf(date).flatMap((shift) =>
        plaFigures(date, shift)
          .reasons.filter((r) => !components.get(r.reasonCode))
          .map((r) => `${date} ${shift ?? 'day'} ${r.reasonCode}`),
      ),
    );
    expect(without).toEqual([]);
  });

  it('every stop lies inside the window', () => {
    expect(
      STOPS.every(
        (s) =>
          s.start >= '2026-11-01T02:30:00Z' &&
          s.end <= '2026-11-15T02:30:00Z' &&
          s.start < s.end,
      ),
    ).toBe(true);
    expect(STOPS.filter((s) => s.unitCode === 'BAG1')).toHaveLength(12);
  });

  it('no Extruder1 FEED-STARVED stop is published any more (7.7 replaces them)', () => {
    expect(
      STOPS.filter(
        (s) => s.unitCode === 'Extruder1' && s.reasonCode === 'FEED-STARVED',
      ),
    ).toEqual([]);
  });

  it('every PLA figure equals the P4 figure built with the twins', () => {
    for (const date of TEST_DAYS)
      for (const shift of shiftsOf(date))
        expect(plaFigures(date, shift)).toEqual(legacyPlaFigures(date, shift));
  });

  it("guard: each P4 twin has its upstream stop's start and end, and P4 counts Extruder1 stop minutes as a union", () => {
    const upstream = STOPS.filter(
      (s) => s.unitCode === 'POLY1' || s.unitCode === 'DRY1',
    );
    expect(P4_TWINS.map((t) => t.key)).toEqual(
      upstream.map((u) => `${u.key}-FEED`),
    );
    P4_TWINS.forEach((twin, i) =>
      expect([twin.start, twin.end]).toEqual([
        upstream[i].start,
        upstream[i].end,
      ]),
    );
    const own = STOPS.filter(
      (s) => s.unitCode === 'Extruder1' && s.reasonCode !== 'FEED-STARVED',
    );
    const overlaps = (a: ScheduledStop, b: ScheduledStop) =>
      a.start < b.end && b.start < a.end;
    expect(P4_TWINS.filter((t) => own.some((o) => overlaps(o, t)))).toEqual([]);
  });

  it("starvedMinutes is the POLY1 ∪ DRY1 stop time in the window less Extruder1's own stops there", () => {
    expect(starvedMinutes('2026-11-08', 'Day')).toBe(64);
    expect(starvedMinutes('2026-11-08', 'Night')).toBe(0);
    expect(starvedMinutes('2026-11-11', null)).toBe(41);
    expect(starvedMinutes('2026-11-01', 'Day')).toBe(0);
  });

  it('every investigation stop key names a scheduled stop (A links R1-1 only)', () => {
    const keys = new Set(STOPS.map((s) => s.key));
    expect(
      INVESTIGATIONS.flatMap((i) => i.stopKeys).filter((k) => !keys.has(k)),
    ).toEqual([]);
  });

  it('27 gateway stops, the repeat failures, no overlapping Extruder1 stops and uncoded stops only from 12 Nov', () => {
    expect(STOPS.filter((s) => s.via === 'gateway')).toHaveLength(27);
    const on = (equipment: string) =>
      STOPS.filter((s) => s.equipmentCode === equipment).length;
    expect([
      on('EXT1-GP'),
      on('Pelletizer1'),
      on('EXT1-SC'),
      on('POLY1-CMP'),
    ]).toEqual([6, 6, 4, 2]);
    const ext1 = STOPS.filter((s) => s.unitCode === 'Extruder1').sort((a, b) =>
      a.start.localeCompare(b.start),
    );
    ext1.slice(1).forEach((s, i) => expect(s.start >= ext1[i].end).toBe(true));
    STOPS.filter((s) => s.reasonCode === null).forEach((s) =>
      expect(s.start >= '2026-11-12T02:30:00Z').toBe(true),
    );
  });

  it('every declared day lies between 600 t and the 672 t plan', () => {
    for (const date of TEST_DAYS) {
      const actual = shiftsOf(date)
        .map((shift) => plaFigures(date, shift).actual)
        .reduce((a, b) => a + b, 0);
      expect(actual).toBeGreaterThanOrEqual(600);
      expect(actual).toBeLessThan(672);
    }
  });
});
