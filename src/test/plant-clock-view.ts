import type { PlantClockView } from '@/api/v2/types/plant-clock';

/** A complete plant clock answer (every field of `PlantClockV2View`) for HDPE-TRAIN on 2 Nov 2026, 06:00 Tehran day start. */
export function hdpeClockView(overrides: Partial<PlantClockView> = {}): PlantClockView {
  return {
    timeZone: 'Asia/Tehran',
    at: '2026-11-03T00:30:00.000Z',
    operationalDate: '2026-11-02',
    dayStart: '06:00',
    dayWindow: { start: '2026-11-02T02:30:00.000Z', end: '2026-11-03T02:30:00.000Z' },
    calendarVersionId: '00000000-0000-4000-8000-000000000001',
    weekStart: 'saturday',
    weekKey: '2026-10-31',
    weekendDays: [4, 5],
    calendarSystem: 'persian',
    monthKey: '1405-08',
    range: null,
    ...overrides,
  };
}

const DAY_MS = 86_400_000;
/** 06:00 Asia/Tehran (UTC+03:30, no DST since 2022) on the UTC clock. */
const TEHRAN_DAY_START_UTC = '02:30:00.000Z';
const tehranStart = (date: string) => `${date}T${TEHRAN_DAY_START_UTC}`;
const nextDate = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);

/** The server range of HDPE-TRAIN's production days `fromDate`…`toDate` (06:00 Tehran day start), as `/v2/plant-clock` answers. */
export function tehranDayRange(fromDate: string, toDate: string): NonNullable<PlantClockView['range']> {
  const days: Array<{ date: string; start: string; end: string }> = [];
  for (let date = fromDate; date <= toDate; date = nextDate(date)) days.push({ date, start: tehranStart(date), end: tehranStart(nextDate(date)) });
  return { fromDate, toDate, start: tehranStart(fromDate), end: tehranStart(nextDate(toDate)), days };
}

/** The HDPE clock answer for a `/v2/plant-clock` request (its range when `fromDate` / `toDate` are asked); null for any other URL. */
export function plantClockReply(url: URL, overrides: Partial<PlantClockView> = {}): PlantClockView | null {
  if (!url.pathname.endsWith('/plant-clock')) return null;
  const fromDate = url.searchParams.get('fromDate');
  const toDate = url.searchParams.get('toDate');
  return hdpeClockView({ range: fromDate && toDate ? tehranDayRange(fromDate, toDate) : null, ...overrides });
}

/**
 * A `vi.mock('@/api/v2/queries/plant-clock', …)` factory for component tests without a fetch stub: the HDPE clock
 * (`overrides` applied) and its server ranges, answered at once.
 */
export function plantClockModuleMock(overrides: Partial<PlantClockView> = {}) {
  const clock = hdpeClockView(overrides);
  return {
    usePlantClock: () => ({ clock, loading: false, error: null }),
    usePlantDayRange: (fromDate: string | null, toDate: string | null) => ({ range: fromDate && toDate ? tehranDayRange(fromDate, toDate) : null, loading: false }),
  };
}
