/**
 * Signal views of the integration console (plan 3.7), mirrored by hand from `src/v2/signals/signal-v2.view.ts`. The
 * source and attribute mapping views went with their routes in P8 8.1d.
 */
export interface SignalView {
  id: string;
  connectionId: string;
  name: string;
  sourceKey: string;
  sourceBinding: Record<string, unknown>;
  unitId: string;
  assetId: string | null;
  productId: string | null;
  semanticType: string;
  canonicalUom: string | null;
  rateTimebase: string | null;
  interpolation: string;
  maxGapSeconds: number;
  resetPolicy: string;
  isAuthority: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  version: number;
  rowVersion: number;
  createdAt: string;
}

/** POST /signals/{id}/preview: the quantity engine result as the server computed it. */
export interface SignalPreviewView {
  signalId: string;
  window: { from: string; to: string };
  engine: string;
  result: unknown;
  samples: Array<{
    observedAt: string;
    value: string | null;
    stateName: string | null;
    quality: string;
    sourceRevision: string;
    revisions: number;
    inWindow: boolean;
  }>;
  piTotals: Array<{ periodStart: string; periodEnd: string; total: string | null; quality: string; timebase: string }>;
}

export interface SignalBackfillView {
  id: string;
  signalId: string;
  from: string;
  to: string;
  state: 'queued' | 'running' | 'completed' | 'failed';
  reason: string;
  ingestionJobId: string | null;
  detail: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}
