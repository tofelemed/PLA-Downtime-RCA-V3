import { useQuery } from '@tanstack/react-query';
import { v2Request } from '../client';
import { ifMatchOf } from '../etag-cache';
import type { BodyOf } from '../schema-types';
import type {
  CalendarPreviewView,
  CalendarPublishView,
  CalendarVersionView,
  CrewRotationCreatedView,
  CrewRotationView,
  CrewView,
  OwnCalendarUnitsView,
} from '../types/calendars';
import { v2 } from '../v2';
import type { ChangeNotice } from './invalidation';
import { v2Keys } from './query-keys';
import { STALE_TIME } from './stale-times';
import { usePagedQuery } from './use-paged-query';
import { useV2Command } from './use-v2-command';
import { useV2InfiniteList } from './use-v2-list';
import { useV2TenantId } from './use-v2-tenant';

export interface CalendarFilters {
  siteId?: string;
  unitId?: string;
}

/** Calendar versions of a site or of a unit's overrides (plan 2.1), newest last. */
export function useCalendarVersions(filters: CalendarFilters, enabled = true) {
  const query = { ...(filters.siteId ? { siteId: filters.siteId } : {}), ...(filters.unitId ? { unitId: filters.unitId } : {}) };
  return useV2InfiniteList<CalendarVersionView>({
    resource: 'calendars',
    path: '/calendar-versions',
    query: { ...query, limit: 200 },
    key: { filters: { kind: 'calendar-versions', ...query } },
    enabled,
  });
}

/**
 * The list query of one calendar's versions: a unit's overrides (`unitId`), or the site calendar without the
 * unit overrides of that site (`siteId` + `siteOnly`), so every server page holds only rows of that calendar.
 */
export function calendarVersionListQuery(filters: CalendarFilters): Record<string, string | boolean> {
  if (filters.unitId) return { unitId: filters.unitId };
  return filters.siteId ? { siteId: filters.siteId, siteOnly: true } : { siteOnly: true };
}

/** Versions of one calendar (Setup › Calendars & crews), 20 per page with the numbered pager. */
export function useCalendarVersionPage(filters: CalendarFilters, enabled = true) {
  const query = calendarVersionListQuery(filters);
  return usePagedQuery<CalendarVersionView>({
    resource: 'calendars',
    path: '/calendar-versions',
    query,
    key: { filters: { kind: 'calendar-versions', ...query } },
    enabled,
  });
}

/** The units of a site on their own calendar today (page 52 Ask 52.2); no request without a site. */
export function useOwnCalendarUnits(siteId: string | null | undefined) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', 'calendars', { filters: { kind: 'own-calendar-units', siteId: siteId ?? null } }),
    enabled: Boolean(tenantId && siteId),
    staleTime: STALE_TIME.calendars,
    queryFn: async ({ signal }) =>
      (await v2Request<OwnCalendarUnitsView>({ method: 'GET', path: '/calendar-versions/own-calendar-units', query: { siteId: siteId as string }, signal })).data,
  });
}

export function useCrews(siteId?: string, enabled = true) {
  return useV2InfiniteList<CrewView>({
    resource: 'crews',
    path: '/crews',
    query: { ...(siteId ? { siteId } : {}), limit: 200 },
    key: { filters: { kind: 'crews', siteId: siteId ?? null } },
    enabled,
  });
}

export function useCrewRotations(crewId: string | null) {
  return useV2InfiniteList<CrewRotationView>({
    resource: 'crews',
    path: '/crew-rotations',
    query: { crewId: crewId ?? undefined, limit: 200 },
    key: { filters: { kind: 'crew-rotations', crewId } },
    enabled: crewId !== null,
  });
}

function useCalendarCommand<TInput, TResult>(entityType: string, run: (input: TInput, idempotencyKey: string) => Promise<TResult>) {
  const tenantId = useV2TenantId();
  const notice = (): ChangeNotice | null => (tenantId ? { tenantId, entityType, window: null } : null);
  return useV2Command<TInput, TResult>({ run: ({ input, idempotencyKey }) => run(input, idempotencyKey), changes: notice });
}

export type CalendarCreateBody = BodyOf<'/api/v2/calendar-versions', 'post'>;
export type CalendarPatchBody = BodyOf<'/api/v2/calendar-versions/{id}', 'patch'>;
export type CalendarPreviewBody = BodyOf<'/api/v2/calendars/preview', 'post'>;

export function useCreateCalendarVersion() {
  return useCalendarCommand<CalendarCreateBody, CalendarVersionView>('calendar_version', async (body, idempotencyKey) =>
    (await v2.post<CalendarVersionView, '/api/v2/calendar-versions'>('/api/v2/calendar-versions', { body, idempotencyKey })).data,
  );
}

/** Draft edit (`If-Match`); a published version answers 409 and the editor offers a new version. */
export function usePatchCalendarVersion() {
  return useCalendarCommand<{ version: Pick<CalendarVersionView, 'id' | 'rowVersion'>; body: CalendarPatchBody }, CalendarVersionView>(
    'calendar_version',
    async (input) =>
      (await v2.patch<CalendarVersionView, '/api/v2/calendar-versions/{id}'>('/api/v2/calendar-versions/{id}', {
        path: { id: input.version.id },
        body: input.body,
        ifMatch: ifMatchOf(input.version.rowVersion),
      })).data,
  );
}

export function usePublishCalendarVersion() {
  return useCalendarCommand<{ id: string; reason?: string }, CalendarPublishView>('calendar_version', async (input, idempotencyKey) =>
    (await v2.post<CalendarPublishView, '/api/v2/calendar-versions/{id}/publish'>('/api/v2/calendar-versions/{id}/publish', {
      path: { id: input.id },
      body: input.reason ? { reason: input.reason } : {},
      idempotencyKey,
    })).data,
  );
}

/** CAL01/02 preview: instances, DST warnings and the diff — read-only, started by the user (never on render). */
export function useCalendarPreview() {
  return useV2Command<CalendarPreviewBody, CalendarPreviewView>({
    run: async ({ input, idempotencyKey }) =>
      (await v2.post<CalendarPreviewView, '/api/v2/calendars/preview'>('/api/v2/calendars/preview', { body: input, idempotencyKey })).data,
    changes: () => null,
  });
}

export function useCreateCrew() {
  return useCalendarCommand<BodyOf<'/api/v2/crews', 'post'>, CrewView>('crew', async (body, idempotencyKey) =>
    (await v2.post<CrewView, '/api/v2/crews'>('/api/v2/crews', { body, idempotencyKey })).data,
  );
}

export function useCreateCrewRotation() {
  return useCalendarCommand<BodyOf<'/api/v2/crew-rotations', 'post'>, CrewRotationCreatedView>('crew', async (body, idempotencyKey) =>
    (await v2.post<CrewRotationCreatedView, '/api/v2/crew-rotations'>('/api/v2/crew-rotations', { body, idempotencyKey })).data,
  );
}

export type CrewRotationChangeBody = BodyOf<'/api/v2/crew-rotations/{id}', 'patch'>;

/**
 * Changes a rotation (`If-Match`, 7.2b): the end date at any time, pattern and start only before it starts (409
 * ROTATION_STARTED); an overlap is 409 CREW_ROTATION_OVERLAP. Invalidates the rotations and the shift instances.
 */
export function useChangeRotation() {
  return useCalendarCommand<{ rotation: Pick<CrewRotationView, 'id' | 'rowVersion'>; body: CrewRotationChangeBody }, CrewRotationCreatedView>(
    'crew',
    async (input) =>
      (await v2.patch<CrewRotationCreatedView, '/api/v2/crew-rotations/{id}'>('/api/v2/crew-rotations/{id}', {
        path: { id: input.rotation.id },
        body: input.body,
        ifMatch: ifMatchOf(input.rotation.rowVersion),
      })).data,
  );
}

/** Deletes a rotation that has not started (409 ROTATION_STARTED otherwise); invalidates rotations and shift instances. */
export function useDeleteRotation() {
  return useCalendarCommand<{ id: string }, void>('crew', async (input) => {
    await v2Request<void>({ method: 'DELETE', path: `/crew-rotations/${encodeURIComponent(input.id)}` });
  });
}
