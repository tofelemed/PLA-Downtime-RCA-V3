import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSignalsPage } from '@/api/v2/queries/signals';
import type { SignalView } from '@/api/v2/types/integration-mappings';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { useUnitNames } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { EmptyNextStep } from '../components/empty-next-step';
import { IntegrationCard } from '../components/integration-card';
import { newSignalPath } from '../paths';
import { SignalActions } from './signal-actions';
import { signalColumns } from './signal-columns';
import { SIGNALS_HELP } from './signals-help';

/** "New signal", the Signals card's one primary (page 56 ruling 6; was "Define signal"). */
function NewSignal({ connectionId }: { connectionId: string }) {
  return (
    <Button asChild>
      <Link to={newSignalPath(connectionId)} data-testid="new-signal">
        <ActionIcon.add className="mr-1 h-4 w-4" aria-hidden="true" /> New signal
      </Link>
    </Button>
  );
}

export interface SignalsPanelProps {
  connectionId: string;
  timezone: string;
  allowBackfill?: boolean;
}

/**
 * Typed signals of a connection (plan 1.7; page 56 ruling 24), every version, 20 per page: a name opens its trend in the
 * historian; "Preview" opens a card titled with the signal, with its stored quantity for a period (writers can backfill
 * PI signals).
 */
export function SignalsPanel({ connectionId, timezone, allowBackfill = true }: SignalsPanelProps) {
  const { canWriteIntegration } = useCapabilities();
  const signals = useSignalsPage(connectionId);
  const units = useUnitNames();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [selected, setSelected] = useState<SignalView | null>(null);
  const columns = useMemo(
    () => signalColumns({ wide, allowBackfill, unitName: units.nameOf, selectedId: selected?.id ?? null, onSelect: setSelected }),
    [wide, allowBackfill, units, selected],
  );
  return (
    <div className="space-y-4">
      <IntegrationCard title="Signals" help={SIGNALS_HELP} actions={canWriteIntegration ? <NewSignal connectionId={connectionId} /> : undefined} testId="signals-panel">
        <DataTable
          caption="Signals"
          columns={columns}
          rows={signals.rows}
          getRowKey={(signal) => signal.id}
          pager={signals.pager}
          status={signals.status}
          empty={{ title: 'No signals yet', text: 'No signals yet', action: <EmptyNextStep text="Define the measurements this connection delivers." /> }}
        />
      </IntegrationCard>
      {selected && <SignalActions key={selected.id} signal={selected} timezone={timezone} allowBackfill={allowBackfill} />}
    </div>
  );
}
