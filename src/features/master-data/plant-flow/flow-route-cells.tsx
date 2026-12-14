import type { FlowRouteView } from '@/api/v2/types/plant-model';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { isBuffered } from './flow-route-text';

/**
 * The route's name only, "unit100 → unit200", never cut (owner 14 Dec 2026: the first column holds the name); the route's
 * notes are its hover (Ask 48.1).
 */
export function RouteName({ route, unitName }: { route: FlowRouteView; unitName: (id: string) => string }) {
  return (
    <span data-testid="flow-route-row" title={route.notes ?? undefined}>
      {unitName(route.fromUnitId)} → {unitName(route.toUnitId)}
    </span>
  );
}

/** "5–65 t" when either operating level is set (Ask 48.1), "Levels 5–65 t" with `prefixed`; the server's values, only formatted. */
export function LevelsText({ route, prefixed = true }: { route: FlowRouteView; prefixed?: boolean }) {
  const { decimal } = useNumberFormat();
  if (!route.minOperatingLevel && !route.maxOperatingLevel) return null;
  const level = (value: string | null) => (value ? decimal(value, QUANTITY_DIGITS) : 'Not set');
  const range = `${level(route.minOperatingLevel)}–${level(route.maxOperatingLevel)} ${route.inventoryUom ?? ''}`.trimEnd();
  return <>{prefixed ? `Levels ${range}` : range}</>;
}

/**
 * A buffer figure (usable inventory, draw): the server's quantity with its unit; "Not set" on a buffered route without it;
 * empty on a direct route, whose Buffer cell already says why.
 */
export function BufferAmount({ route, value }: { route: FlowRouteView; value: string | null }) {
  if (!isBuffered(route)) return null;
  if (!value) return <span className="text-muted-foreground">Not set</span>;
  return <Quantity value={value} uom={route.inventoryUom} />;
}
