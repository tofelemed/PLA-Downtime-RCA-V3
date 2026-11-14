import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useConnections, useUpdateConnection } from '@/api/v2/queries/integration-connections';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/components/ui/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ObjectSearchSelect, PageBand, type ObjectSearchOption } from '@/features/ux-kit/band';
import { BandFacts } from '@/features/ux-kit/band/band-read-only-field';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { ActionIcon } from '@/lib/icons';
import { DANGER_APART, FLAT_EXIT } from '../components/band-links';
import { ConsoleRefusal } from '../components/console-refusal';
import { useBackTarget } from '../hooks/use-back-target';
import { endpointSummary } from '../model/endpoint-summary';
import { isSourceSupported } from '../model/source-types';
import { feedsOfEndpoint } from '../mqtt/model/feeds';
import { productionLossEventsHref } from '../mqtt/production-loss-events-tab';
import { connectionPath, consolePath, editConnectionPath } from '../paths';
import { ConnectionStateBadge } from './connection-cells';

export interface ConnectionBandProps {
  connectionId: string;
  /** undefined while the connection loads or failed: the band keeps its selector (page 56 S1) */
  connection?: ConnectionView;
  /** the open tab, kept when another connection is chosen */
  tab: string | null;
}

function ConnectionCommands({ connection }: { connection: ConnectionView }) {
  const update = useUpdateConnection();
  const toggle = () => update.submit({ connection, body: { isActive: !connection.isActive } });
  return (
    <>
      <Button asChild variant="outline">
        <Link to={editConnectionPath(connection.id)} data-testid="connection-edit">
          <ActionIcon.edit className="mr-1 h-4 w-4" aria-hidden="true" /> Edit
        </Link>
      </Button>
      {connection.isActive ? (
        <ConfirmDialog
          trigger={
            <Button variant="outline" className={DANGER_APART} disabled={update.isPending} data-testid="connection-toggle">
              Deactivate
            </Button>
          }
          title={`Deactivate ${connection.displayName}?`}
          description="Its jobs stop reading from the source until the connection is activated again."
          confirmLabel="Deactivate"
          destructive
          onConfirm={toggle}
        />
      ) : (
        <Button variant="outline" onClick={() => void toggle().catch(() => null)} disabled={update.isPending} data-testid="connection-toggle">
          Activate
        </Button>
      )}
      <ConsoleRefusal error={update.error} />
    </>
  );
}

/** "Production loss events ↗" for a connection with PLA feeds: the Event Hub list of their units' events (ruling 7). */
function ProductionLossEventsExit({ connection }: { connection: ConnectionView }) {
  const plaUnits = (feedsOfEndpoint(connection.endpointConfig) ?? []).filter((feed) => feed.purpose === 'pla').map((feed) => feed.unitId);
  if (plaUnits.length === 0) return null;
  const units = [...new Set(plaUnits.filter(Boolean))].join(',');
  return (
    <Link to={productionLossEventsHref(units)} className={FLAT_EXIT} data-testid="production-loss-events-link">
      Production loss events
      <ExitGlyph />
    </Link>
  );
}

/** "MQTT 5 · mqtt://… · 2 feeds (PLA, downtime) · Settings version 1 · Credential stored (write-only)". */
function ConnectionFacts({ connection }: { connection: ConnectionView }) {
  return (
    <BandFacts>
      <span className="break-all">
        <span data-testid="connection-endpoint">{endpointSummary(connection)}</span>
        {` · Settings version ${connection.configVersion} · `}
        <span data-testid="connection-secret">{connection.hasSecret ? 'Credential stored (write-only)' : 'Credential not stored'}</span>
      </span>
    </BandFacts>
  );
}

function useConnectionOptions() {
  const connections = useConnections(true);
  return connections.items.map((item) => ({ value: item.id, label: item.isActive ? item.displayName : `${item.displayName} (inactive)` }));
}

interface BandEndProps {
  connection?: ConnectionView;
  back: string;
}

/** The band's far end: the writers' commands, then the exits (page 56 ruling 5). */
function BandEnd({ connection, back }: BandEndProps) {
  const { canWriteIntegration } = useCapabilities();
  const writable = connection !== undefined && isSourceSupported(connection.sourceType) && canWriteIntegration;
  return (
    <>
      {writable && <ConnectionCommands connection={connection} />}
      {connection && <ProductionLossEventsExit connection={connection} />}
      <Link to={back} className={FLAT_EXIT} data-testid="all-connections">
        All connections
        <ExitGlyph />
      </Link>
    </>
  );
}

/** What the folded band and the selector read: "<name> · <state>", or the chosen option while the connection loads. */
function bandWords(connectionId: string, connection: ConnectionView | undefined, options: readonly ObjectSearchOption[]) {
  if (connection) return { name: connection.displayName, summary: `${connection.displayName} · ${connection.isActive ? 'Active' : 'Inactive'}` };
  const name = options.find((option) => option.value === connectionId)?.label ?? 'Connection';
  return { name, summary: name };
}

/**
 * A connection's object band (page 56 ruling 5): the connection selector first, its facts, its state; at the far end
 * Edit, Deactivate / Activate (set apart), "Production loss events ↗" and "All connections ↗" (the list as left).
 * Below 640 px it folds into "<name> · <state>".
 */
export function ConnectionBand({ connectionId, connection, tab }: ConnectionBandProps) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const options = useConnectionOptions();
  const back = useBackTarget(consolePath());
  const words = bandWords(connectionId, connection, options);
  const choose = (next: string[]) => {
    if (next[0]) navigate(connectionPath(next[0], tab ?? undefined), { state });
  };
  return (
    <PageBand label="Connection" summary={words.summary} end={<BandEnd connection={connection} back={back} />} testId="connection-band">
      <ObjectSearchSelect mode="single" label="Connection" allLabel={words.name} selectedLabel={connection?.displayName} options={options} selected={[connectionId]} onChange={choose} testId="connection-select" />
      {connection && <ConnectionFacts connection={connection} />}
      {connection && <ConnectionStateBadge active={connection.isActive} testId="connection-active" />}
    </PageBand>
  );
}
