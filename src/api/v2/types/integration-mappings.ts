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
