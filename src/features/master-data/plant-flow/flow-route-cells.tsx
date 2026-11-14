import type { FlowRouteView } from '@/api/v2/types/plant-model';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { bufferNameText, isBuffered } from './flow-route-text';

/** "unit100 → unit200", strong, with the route's notes as a muted line cut at one line, in full on hover (Ask 48.1). */
export function RouteName({ route, unitName }: { route: FlowRouteView; unitName: (id: string) => string }) {
  return (
    <div className="min-w-0">
      <span className="font-medium" data-testid="flow-route-row">
        {unitName(route.fromUnitId)} → {unitName(route.toUnitId)}
      </span>
      {route.notes && (
        <p className="max-w-[18rem] truncate text-xs text-muted-foreground" title={route.notes}>
          {route.notes}
        </p>
      )}
    </div>
  );
}

/** "Levels 5–65 t" when either operating level is set (Ask 48.1); the server's values, only formatted. */
export function LevelsText({ route }: { route: FlowRouteView }) {
  const { decimal } = useNumberFormat();
  if (!route.minOperatingLevel && !route.maxOperatingLevel) return null;
  const level = (value: string | null) => (value ? decimal(value, QUANTITY_DIGITS) : 'Not set');
  return <>{`Levels ${level(route.minOperatingLevel)}–${level(route.maxOperatingLevel)} ${route.inventoryUom ?? ''}`.trimEnd()}</>;
}

/** The Buffer cell: its name, and its operating levels as a muted second line. */
export function BufferCell({ route }: { route: FlowRouteView }) {
  return (
    <div>
      <span>{bufferNameText(route)}</span>
      {(route.minOperatingLevel || route.maxOperatingLevel) && (
        <p className="text-xs text-muted-foreground">
          <LevelsText route={route} />
        </p>
      )}
    </div>
  );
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
