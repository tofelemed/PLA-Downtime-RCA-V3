import { Link } from 'react-router-dom';
import { useStandbyRecordsPage, type StandbyWindow } from '@/api/v2/queries/reliability-standby';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { useAssetLookup } from '../shared/use-asset-lookup';
import { useOperationTimes } from '../work-orders/work-order-times';
import { STANDBY_PATH } from './standby-import-model';
import { logHelp } from './standby-help';
import { logColumns } from './standby-log-columns';

export interface StandbyLogCardProps {
  window: StandbyWindow;
  format: ReliabilityFormat;
  /** '' = every asset; else the asset a measures row's "Log ↓" chose (`?assetId=`) */
  assetId: string;
  onShowEvery: () => void;
  canWrite: boolean;
}

/** "Import log CSV" in the card's head (was a header action), for standby writers. */
function ImportLink() {
  return (
    <Button asChild variant="outline" data-testid="standby-import-open">
      <Link to={`${STANDBY_PATH}/import`}>
        <ActionIcon.import aria-hidden="true" />
        Import log CSV
      </Link>
    </Button>
  );
}

/** The drill's filter said under the head (D2): "Standby feed pump · P-101B only" and the way back to every asset. */
function AssetFilterLine({ label, onShowEvery }: { label: string; onShowEvery: () => void }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm" role="status">
      <span>{label} only</span>
      <Button type="button" size="sm" variant="ghost" onClick={onShowEvery}>
        Show every asset
      </Button>
    </p>
  );
}

/**
 * The window's log entries (page 47 ruling 23, Ask 47.3): a framed card with "Import log CSV" and its help, the entries
 * overlapping the window as the server filters them (20 per keyset page), one asset's entries after "Log ↓".
 */
export function StandbyLogCard({ window, format, assetId, onShowEvery, canWrite }: StandbyLogCardProps) {
  const records = useStandbyRecordsPage(window, assetId || undefined);
  const { labelOf } = useAssetLookup();
  const times = useOperationTimes(format.timezone);
  const wide = useMediaQuery('(min-width: 640px)', true);
  return (
    <Section framed title="Log entries" id="standby-log-card" actions={canWrite ? <ImportLink /> : undefined} help={logHelp()} attributes={{ 'data-testid': 'standby-log' }}>
      <div className="space-y-2">
        {assetId && <AssetFilterLine label={labelOf(assetId)} onShowEvery={onShowEvery} />}
        <DataTable
          caption="Standby log entries"
          columns={logColumns({ times, assetLabel: labelOf }, wide)}
          rows={records.rows}
          pager={records.pager}
          getRowKey={(r) => r.id}
          status={records.status}
          empty={{ title: 'No log entries in this window', text: 'No log entries in this window.' }}
        />
      </div>
    </Section>
  );
}
