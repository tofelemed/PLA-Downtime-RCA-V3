import { createElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import type { CalendarVersionView } from '@/api/v2/types/calendars';
import { jsonResponse, listPage, type V2Call } from '@/test/v2-fetch';
import { CREWS, DRAFT_V3, EXT_V1, EXT_V2, ROTATION, SITE_V1 } from './page52-fixtures';
import { PlanningPage } from './planning-page';
import { CalendarVersionPage, NewCalendarVersionPage } from './calendars/calendar-editor-page';

export * from './page52-fixtures';

/** What the stubbed server holds for one spec. */
export interface CalendarWorld {
  /** the plant's sites: with two or more the Site level shows */
  sites: unknown[];
  site: CalendarVersionView[];
  unit: Record<string, CalendarVersionView[]>;
  own: string[] | null;
  /** the production day the own-calendar answer is for; null = no published site calendar yet */
  ownAsOf: string | null;
  crews: unknown[];
  rotations: unknown[];
  versions: Record<string, CalendarVersionView>;
  failList?: boolean;
}

export const world = (patch: Partial<CalendarWorld> = {}): CalendarWorld => ({
  sites: [],
  site: [SITE_V1],
  unit: { u1: [EXT_V1, EXT_V2] },
  own: ['u1'],
  ownAsOf: '2026-11-14',
  crews: CREWS,
  rotations: [ROTATION],
  versions: { 'site-v1': SITE_V1, 'u1-v1': EXT_V1, 'u1-v2': EXT_V2, d3: DRAFT_V3 },
  ...patch,
});

const refusal = (status: number, code: string) => jsonResponse(status, { code, message: code, correlationId: 'c', retryable: false });

/** The calendar version reads: the own-calendar units, a calendar's list, one version. */
function versionReads(w: CalendarWorld, call: V2Call): Response | undefined {
  const path = call.url.pathname;
  if (path.endsWith('/calendar-versions/own-calendar-units')) return w.own ? jsonResponse(200, { siteId: 's1', asOfDate: w.ownAsOf, unitIds: w.own }) : refusal(404, 'NOT_FOUND');
  if (path.endsWith('/calendar-versions')) {
    if (w.failList) return refusal(500, 'INTERNAL');
    const unitId = call.url.searchParams.get('unitId');
    return jsonResponse(200, listPage(unitId ? (w.unit[unitId] ?? []) : w.site));
  }
  const one = /\/calendar-versions\/([^/]+)$/.exec(path)?.[1];
  return one && w.versions[one] ? jsonResponse(200, w.versions[one]) : undefined;
}

/** The plant's active units the band's unit field lists (UI review 52.4, page 51's field). */
const UNITS = [
  { id: 'u1', code: 'EXT1', name: 'HDPE Extruder 1', status: 'active' },
  { id: 'u2', code: 'EXT2', name: 'HDPE Extruder 2', status: 'active' },
];

/** The GET answers of a calendar world (the specs add their command answers before it). */
export function readsOf(w: CalendarWorld) {
  return (call: V2Call): Response | undefined => {
    if (call.method !== 'GET') return undefined;
    const path = call.url.pathname;
    if (path.endsWith('/units')) return jsonResponse(200, listPage(UNITS));
    if (path.endsWith('/sites')) return jsonResponse(200, listPage(w.sites));
    if (path.endsWith('/crews')) return jsonResponse(200, listPage(w.crews));
    if (path.endsWith('/crew-rotations')) return jsonResponse(200, listPage(w.rotations));
    return versionReads(w, call);
  };
}

export const narrow = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

function Address() {
  const { pathname, search } = useLocation();
  return createElement('p', { 'data-testid': 'address' }, `${pathname}${search}`);
}

/** The calendars list and the version pages at `at`. */
export function openAt(at: string) {
  const route = (path: string, element: ReturnType<typeof createElement>) => createElement(Route, { key: path, path, element });
  const routes = createElement(
    Routes,
    null,
    route('/setup/calendars', createElement(PlanningPage, { view: 'calendars' })),
    route('/planning/calendars/new', createElement(NewCalendarVersionPage)),
    route('/planning/calendars/:versionId', createElement(CalendarVersionPage)),
    route('/planning/calendars/:versionId/edit', createElement(CalendarVersionPage)),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [at] }, routes, createElement(Address))));
}
