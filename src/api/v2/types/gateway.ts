import type { components } from '../schema';

/** `GET /api/v2/connections/:id/code-aliases` (backend `src/v2/intake/code-alias-v2.view.ts`, P3 3.4). */
export type CodeAliasView = components['schemas']['CodeAliasV2View'];
export type CodeAliasListView = components['schemas']['CodeAliasListV2View'];
export type CodeAliasCreateBody = components['schemas']['CreateCodeAliasV2Dto'];
export type CodeAliasField = CodeAliasView['field'];

/** `GET /api/v2/connections/:id/gateway-health` (backend `src/v2/intake/gateway-health-v2.view.ts`, P3 3.7). */
export type GatewayHealthView = components['schemas']['GatewayHealthV2View'];
export type GatewayStateView = components['schemas']['GatewayHealthGatewayV2View'];
export type GatewayArrivalView = components['schemas']['GatewayHealthArrivalV2View'];
export type GatewayPointIssueView = components['schemas']['GatewayHealthPointIssueV2View'];
export type GatewayAlertView = components['schemas']['GatewayHealthAlertV2View'];
export type GatewayAlertPageView = components['schemas']['GatewayHealthAlertPageV2View'];

/** `GET /api/v2/intake/capabilities` → `gateway.messageTypes[]`. */
export type GatewayMessageTypeView = components['schemas']['GatewayMessageTypeV2View'];
