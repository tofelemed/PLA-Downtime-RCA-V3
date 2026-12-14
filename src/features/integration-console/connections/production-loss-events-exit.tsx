import { Link } from 'react-router-dom';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/features/ux-kit/controls/button';
import { record } from '../mqtt/model/mqtt-form';
import { productionLossEventsHref } from '../paths';

/** The PLA unit codes a connection was saved with before 12 Dec 2026 (its old `monitoring` block), else none. */
function storedPlaUnitCodes(connection: ConnectionView): string[] {
  const units = record(record(connection.endpointConfig.payloadProfile).monitoring).plaUnits;
  return Array.isArray(units) ? units.filter((unit): unit is string => typeof unit === 'string') : [];
}

const hasPlaMessages = (connection: ConnectionView) => (connection.lastMessages ?? []).some((entry) => entry.messageType === 'pla_declared');

/**
 * "Production loss events" (ruling 7), a grey button in the page header: the Event Hub list of production loss events,
 * narrowed to the PLA units the connection was saved with when it has them; shown once the connection has a PLA message
 * or such units.
 */
export function ProductionLossEventsExit({ connection }: { connection: ConnectionView }) {
  const units = useUnits();
  const codes = storedPlaUnitCodes(connection);
  const ids = flattenPages(units.data?.pages)
    .filter((unit) => codes.includes(unit.code))
    .map((unit) => unit.id);
  if (ids.length === 0 && !hasPlaMessages(connection)) return null;
  return (
    <Button asChild variant="secondary">
      <Link to={productionLossEventsHref(ids.join(','))} data-testid="production-loss-events-link">
        Production loss events
      </Link>
    </Button>
  );
}
