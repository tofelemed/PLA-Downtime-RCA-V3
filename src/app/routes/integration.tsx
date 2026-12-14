import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { IntegrationPageGate } from '@/features/integration-console/integration-page-gate';
import { lazyNamedWithPreload } from '@/lib/lazy-with-preload';
import { withGateEyebrow } from './route-gates';
import type { AppRoute } from './route-types';

const ConsolePage = lazyNamedWithPreload(() => import('@/features/integration-console/pages/console-page'), 'ConsolePage');
const ConnectionPage = lazyNamedWithPreload(() => import('@/features/integration-console/pages/connection-page'), 'ConnectionPage');
const ConnectionEditorPage = lazyNamedWithPreload(() => import('@/features/integration-console/pages/connection-editor-page'), 'ConnectionEditorPage');
const ExceptionPage = lazyNamedWithPreload(() => import('@/features/integration-console/pages/exception-page'), 'ExceptionPage');

const TITLE = 'Connectivity';

/** A route of the section with its page gate; `canReachIntegration` is also the route gate. */
function gated(path: string, page: ReactNode, preload: () => Promise<unknown>): AppRoute {
  return {
    path,
    element: <IntegrationPageGate title={TITLE}>{page}</IntegrationPageGate>,
    preload,
    requires: 'canReachIntegration',
    gateTitle: TITLE,
  };
}

const toConsole = <Navigate to="/connectivity" replace />;

/**
 * Integration area: Connectivity (the integration console and its sub-pages). Owner 18 Oct 2026: SuperAdmin only. A
 * refusal carries the section's eyebrow "Administration" (Connectivity moved there, owner 14 Dec 2026) (pages 43–63 C-1). Source Status Rules were deleted with external
 * reports (P8 8.1b), source mapping rules with the mappings (8.1d), and New signal, Source priority and Enhanced
 * historian with the `measurement` topic (owner 12 Dec 2026): an old link lands on the console.
 */
const integrationRoutes: readonly AppRoute[] = [
  gated('/connectivity', <ConsolePage />, ConsolePage.preload),
  gated('/connectivity/connections/new', <ConnectionEditorPage />, ConnectionEditorPage.preload),
  gated('/connectivity/connections/:connectionId', <ConnectionPage />, ConnectionPage.preload),
  gated('/connectivity/connections/:connectionId/edit', <ConnectionEditorPage />, ConnectionEditorPage.preload),
  gated('/connectivity/quarantine/:exceptionId', <ExceptionPage />, ExceptionPage.preload),
  { path: '/connectivity/mappings/new', element: toConsole },
  { path: '/connectivity/mappings/:mappingId', element: toConsole },
  { path: '/connectivity/source-status', element: toConsole },
  { path: '/connectivity/connections/:connectionId/signals/new', element: toConsole },
  { path: '/connectivity/source-authority', element: toConsole },
  { path: '/enhanced-historian', element: toConsole },
];

export const INTEGRATION_ROUTES: readonly AppRoute[] = withGateEyebrow(integrationRoutes, 'Administration', ['/connectivity', '/enhanced-historian']);
