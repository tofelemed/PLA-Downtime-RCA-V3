import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { IntegrationPageGate } from '@/features/integration-console/integration-page-gate';
import { lazyNamedWithPreload } from '@/lib/lazy-with-preload';
import { withGateEyebrow } from './route-gates';
import type { AppRoute } from './route-types';

const ConsolePage = lazyNamedWithPreload(() => import('@/features/integration-console/pages/console-page'), 'ConsolePage');
const ConnectionPage = lazyNamedWithPreload(() => import('@/features/integration-console/pages/connection-page'), 'ConnectionPage');
const ConnectionEditorPage = lazyNamedWithPreload(() => import('@/features/integration-console/pages/connection-editor-page'), 'ConnectionEditorPage');
const SignalEditorPage = lazyNamedWithPreload(() => import('@/features/integration-console/pages/signal-editor-page'), 'SignalEditorPage');
const ExceptionPage = lazyNamedWithPreload(() => import('@/features/integration-console/pages/exception-page'), 'ExceptionPage');
const SourceAuthorityPage = lazyNamedWithPreload(() => import('@/features/integration-console/source-authority/source-authority-page'), 'SourceAuthorityPage');
const HistorianPage = lazyNamedWithPreload(() => import('@/features/integration-console/historian/historian-page'), 'HistorianPage');

interface Gate {
  title: string;
  requires: 'canReachIntegration' | 'canReviewSourcePriority';
}

const CONSOLE: Gate = { title: 'Connectivity', requires: 'canReachIntegration' };
const SOURCE_PRIORITY: Gate = { title: 'Source priority', requires: 'canReviewSourcePriority' };
const HISTORIAN: Gate = { title: 'Enhanced historian', requires: 'canReachIntegration' };

/** A route of the section with its page gate; `requires` is also the route gate. */
function gated(path: string, page: ReactNode, preload: () => Promise<unknown>, gate: Gate = CONSOLE): AppRoute {
  return {
    path,
    element: <IntegrationPageGate title={gate.title} requires={gate.requires}>{page}</IntegrationPageGate>,
    preload,
    requires: gate.requires,
    gateTitle: gate.title,
  };
}

/**
 * Integration area: Connectivity (the integration console and its sub-pages) and the historian (track T4).
 * Owner 18 Oct 2026: SuperAdmin only. The Source Priority page also opens for its maker-checker approvers, who
 * reach it from the approvals inbox (the menu stays hidden). A refusal carries the section's eyebrow "Integration"
 * (pages 43–63 C-1). Source Status Rules were deleted with external reports (P8 8.1b) and source mapping rules with
 * the mappings (8.1d): an old link lands on the console.
 */
const integrationRoutes: readonly AppRoute[] = [
  gated('/connectivity', <ConsolePage />, ConsolePage.preload),
  gated('/connectivity/connections/new', <ConnectionEditorPage />, ConnectionEditorPage.preload),
  gated('/connectivity/connections/:connectionId', <ConnectionPage />, ConnectionPage.preload),
  gated('/connectivity/connections/:connectionId/edit', <ConnectionEditorPage />, ConnectionEditorPage.preload),
  gated('/connectivity/connections/:connectionId/signals/new', <SignalEditorPage />, SignalEditorPage.preload),
  gated('/connectivity/quarantine/:exceptionId', <ExceptionPage />, ExceptionPage.preload),
  { path: '/connectivity/mappings/new', element: <Navigate to="/connectivity" replace /> },
  { path: '/connectivity/mappings/:mappingId', element: <Navigate to="/connectivity" replace /> },
  { path: '/connectivity/source-status', element: <Navigate to="/connectivity" replace /> },
  gated('/connectivity/source-authority', <SourceAuthorityPage />, SourceAuthorityPage.preload, SOURCE_PRIORITY),
  gated('/enhanced-historian', <HistorianPage />, HistorianPage.preload, HISTORIAN),
];

export const INTEGRATION_ROUTES: readonly AppRoute[] = withGateEyebrow(integrationRoutes, 'Integration', ['/connectivity', '/enhanced-historian']);
