import { DOWNTIME_PAGES, PLA_PAGES } from '@/features/analysis-navigation/analysis-pages';
import { RcaTriggersRedirect } from '@/features/event-hub/rca-policy/rca-triggers-redirect';
import { lazyNamedWithPreload } from '@/lib/lazy-with-preload';
import { PLANNING_ROUTES } from './production-planning';
import type { AppRoute } from './route-types';

/** Event Hub (plan 3.2): list, event pages and the event form (event writers only). */
const EventHub = lazyNamedWithPreload(() => import('@/features/event-hub/event-hub-page'), 'EventHubPage');
const EventDetail = lazyNamedWithPreload(() => import('@/features/event-hub/event-detail-page'), 'EventDetailPage');
const EventForm = lazyNamedWithPreload(() => import('@/features/event-hub/event-form-page'), 'EventFormPage');
/** Downtime Analysis (plan 3.3). */
const DowntimeAnalysis = lazyNamedWithPreload(() => import('@/features/downtime-analysis/downtime-page'), 'DowntimeAnalysisPage');
const PlaAnalyticsV2 = lazyNamedWithPreload(() => import('@/features/pla-analytics/pla-analytics-page'), 'PlaAnalyticsPage');
/** One production day's accounting, opened from a row of the Accounting statement (owner 13 Dec 2026). */
const StatementDay = lazyNamedWithPreload(() => import('@/features/pla-analytics/statement/day/statement-day-page'), 'StatementDayPage');
/** The statement's periods, paged ("All days", owner 13 Dec 2026 round 2). */
const StatementDays = lazyNamedWithPreload(() => import('@/features/pla-analytics/statement/days/statement-days-page'), 'StatementDaysPage');

/** Production area: events, downtime, loss analysis, plans and planning (tracks T1, T2, T6). */
export const PRODUCTION_ROUTES: readonly AppRoute[] = [
  { path: '/events', element: <EventHub />, preload: EventHub.preload },
  // page 31 ruling 22: the form's gate names the section and leads back to the list
  { path: '/events/new', element: <EventForm />, preload: EventForm.preload, requires: 'canWriteEvents', gateTitle: 'New event', gateEyebrow: 'Daily operations', gateBack: { to: '/events', label: 'Event Hub' } },
  // owner 13 Dec 2026: the RCA trigger settings moved to Configuration › RCA library; old links keep their scope and view
  { path: '/events/rca-triggers', element: <RcaTriggersRedirect /> },
  { path: '/events/:eventId', element: <EventDetail />, preload: EventDetail.preload },
  { path: '/events/:eventId/edit', element: <EventForm />, preload: EventForm.preload, requires: 'canWriteEvents', gateTitle: 'Edit event', gateEyebrow: 'Daily operations', gateBack: { to: '/events', label: 'Event Hub' } },
  ...DOWNTIME_PAGES.map((page) => ({ path: page.path, element: <DowntimeAnalysis />, preload: DowntimeAnalysis.preload })),
  // the money-gated Loss valuation leads back to the PLA overview (owner D16, UI review 7.9)
  ...PLA_PAGES.map((page) => ({ path: page.path, element: <PlaAnalyticsV2 />, preload: PlaAnalyticsV2.preload, ...(page.key === 'valuation' ? { gateBack: { to: '/pla-analytics', label: 'PLA overview' } } : {}) })),
  { path: '/pla-analytics/statement/days', element: <StatementDays />, preload: StatementDays.preload },
  { path: '/pla-analytics/statement/day/:date', element: <StatementDay />, preload: StatementDay.preload },
  ...PLANNING_ROUTES,
];
