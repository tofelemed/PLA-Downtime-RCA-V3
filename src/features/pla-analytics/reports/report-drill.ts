import { withAnalysisContext } from '@/features/analysis-navigation/analysis-context';
import { assetStopsHref, stopsToCodeHref } from '../dashboard/dashboard-links';
import type { AnalyticsScope } from '../model/analytics-scope';
import { eventsByReasonLink } from '../model/links';

/**
 * Row drills of the reports (page 40 ruling 15), through the existing link builders: each keeps the band's units and
 * window, and adds its revision, so the rows a drill opens on are the ones the report counted.
 */
const withRevision = (scope: AnalyticsScope, href: string) => withAnalysisContext(href, { approved: scope.approvedOnly });

/** The stops of one reason (Event Hub `reasons`). */
export const reasonStopsDrill = (scope: AnalyticsScope, reasonId: string) => withRevision(scope, eventsByReasonLink(scope, reasonId));

/** The stops still to code (Event Hub "To code"): where a "Not coded" row leads. */
export const stopsToCodeDrill = (scope: AnalyticsScope) => withRevision(scope, stopsToCodeHref(scope));

/** The stops of one asset. */
export const assetStopsDrill = (scope: AnalyticsScope, assetId: string) => withRevision(scope, assetStopsHref(scope, assetId));

/** An event's page, where it is coded or closed. */
export const eventPagePath = (eventId: string) => `/events/${encodeURIComponent(eventId)}`;
