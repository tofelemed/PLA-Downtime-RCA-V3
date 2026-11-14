import type { CalendarVersionView } from '@/api/v2/types/calendars';

/**
 * Fixtures of the page 52 specs: the HDPE-TRAIN site calendar version 1, Extruder 1's own calendar (versions 1 and 2),
 * crews A/B/C (illustrative, the seed's shape); plant zone Asia/Tehran, week from Saturday, today 14 Nov 2026.
 * Test data only. The specs mock the refs, the plant today, the week start and the user names (see their `vi.mock`).
 */
export const REFS = {
  timezone: 'Asia/Tehran',
  timezoneIsFallback: false,
  unitOptions: [
    { value: 'u1', label: 'HDPE Extruder 1' },
    { value: 'u2', label: 'HDPE Extruder 2' },
  ],
  productOptions: [],
  siteOptions: [],
  defaultSiteId: 's1',
  unitName: (id: string | null | undefined) => ({ u1: 'HDPE Extruder 1', u2: 'HDPE Extruder 2' })[id ?? ''] ?? 'Unknown unit',
  productName: () => 'HDPE',
  loading: false,
};

export const NAMES: Record<string, string> = { 'user-bahram': 'Bahram', 'user-reza': 'Reza' };

const base = {
  siteId: 's1',
  timezone: 'Asia/Tehran',
  workingIntervals: [],
  holidays: [],
  exclusions: [],
  publishedBy: 'user-reza',
  publishedAt: '2026-10-28T06:35:00.000Z',
  republishReason: null,
  createdBy: 'user-bahram',
  rowVersion: 2,
  createdAt: '2026-10-27T05:00:00.000Z',
  updatedAt: '2026-10-28T06:35:00.000Z',
};
const ABC = [
  { name: 'A', startLocal: '06:00', endLocal: '14:00' },
  { name: 'B', startLocal: '14:00', endLocal: '22:00' },
  { name: 'C', startLocal: '22:00', endLocal: '06:00' },
];

export const SITE_V1: CalendarVersionView = { ...base, id: 'site-v1', unitId: null, version: 1, state: 'published', operationalDayStart: '06:00', shiftTemplates: ABC, effectiveFrom: '2026-10-17', effectiveTo: null, inForce: true };
export const EXT_V1: CalendarVersionView = { ...base, id: 'u1-v1', unitId: 'u1', version: 1, state: 'published', operationalDayStart: '06:00', shiftTemplates: ABC, effectiveFrom: '2026-10-20', effectiveTo: '2026-10-28', inForce: false };
export const EXT_V2: CalendarVersionView = {
  ...base,
  id: 'u1-v2',
  unitId: 'u1',
  version: 2,
  state: 'published',
  operationalDayStart: '00:00',
  shiftTemplates: [{ name: 'Day', startLocal: '00:00', endLocal: '00:00' }],
  effectiveFrom: '2026-10-28',
  effectiveTo: null,
  inForce: true,
};
export const DRAFT_V3: CalendarVersionView = { ...EXT_V2, id: 'd3', version: 3, state: 'draft', publishedBy: null, publishedAt: null, inForce: false, rowVersion: 1, effectiveFrom: '2026-11-20', createdBy: 'user-bahram' };

export const CREWS = ['A', 'B', 'C'].map((name) => ({ id: `crew-${name.toLowerCase()}`, siteId: 's1', name: `Crew ${name}`, rowVersion: 1, createdAt: '' }));
export const ROTATION = { id: 'rot-1', crewId: 'crew-a', effectiveFrom: '2026-10-17', effectiveTo: null, pattern: { anchorDate: '2026-10-17', cycle: ['A', 'B', 'C'] }, rowVersion: 1 };
