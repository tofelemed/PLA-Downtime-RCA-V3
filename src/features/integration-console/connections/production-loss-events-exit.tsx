import { Link } from 'react-router-dom';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { FLAT_EXIT } from '../components/band-links';
import { gatewayFormFromConnection, isGatewayConnection } from '../mqtt/model/gateway-form';
import { productionLossEventsHref } from '../paths';

/**
 * "Production loss events ↗" for a gateway connection with PLA units (ruling 7): the Event Hub list of those units'
 * events. The gateway names its units by code; the list filters by unit id.
 */
export function ProductionLossEventsExit({ connection }: { connection: ConnectionView }) {
  const units = useUnits();
  const codes = isGatewayConnection(connection) ? gatewayFormFromConnection(connection).plaUnits : [];
  const ids = flattenPages(units.data?.pages)
    .filter((unit) => codes.includes(unit.code))
    .map((unit) => unit.id);
  if (ids.length === 0) return null;
  return (
    <Link to={productionLossEventsHref(ids.join(','))} className={FLAT_EXIT} data-testid="production-loss-events-link">
      Production loss events
      <ExitGlyph />
    </Link>
  );
}
