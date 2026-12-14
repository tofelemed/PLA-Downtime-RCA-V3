import { Link, useNavigate } from 'react-router-dom';
import { useStandbyRecordsPage, type StandbyWindow } from '@/api/v2/queries/reliability-standby';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { CardHeadEnd } from '../shared/card-head-end';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { useOperationTimes } from '../work-orders/work-order-times';
import { STANDBY_PATH } from './standby-import-model';
import { logHelp } from './standby-help';
import { logColumns } from './standby-log-columns';
import type { StandbyAssets } from './use-standby-assets';

const TITLE = 'Log entries';

export interface StandbyLogCardProps {
  window: StandbyWindow;
  format: ReliabilityFormat;
  assets: StandbyAssets;
  /** '' = every asset; else the asset a measures row chose (`?assetId=`) */
  assetId: string;
  onShowEvery: () => void;
  canWrite: boolean;
}

/** "Import" (small, grey) at the right end of the card head, for standby writers. */
function ImportLink() {
  return (
    <Button asChild size="sm" variant="secondary" data-testid="standby-import-open">
      <Link to={`${STANDBY_PATH}/import`}>
        <ActionIcon.import aria-hidden="true" />
        Import
      </Link>
    </Button>
  );
}

/** The drill's filter on the head's left (D2): "P-101B only ×" puts every asset back. */
function AssetChip({ code, onShowEvery }: { code: string; onShowEvery: () => void }) {
  return (
    <button
      type="button"
      onClick={onShowEvery}
      className="inline-flex h-7 items-center gap-1 rounded-full border bg-muted px-2.5 text-xs font-medium hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`${code} only: show every asset`}
      data-testid="standby-log-asset"
    >
      {code} only
      <ActionIcon.close className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}

/**
 * The window's log entries (page 47 ruling 23, Ask 47.3): the entries overlapping the window as the server filters them
 * (20 per keyset page), one asset's after a measures row was opened; a row linked to a stop opens it.
 */
export function StandbyLogCard({ window, format, assets, assetId, onShowEvery, canWrite }: StandbyLogCardProps) {
  const records = useStandbyRecordsPage(window, assetId || undefined);
  const times = useOperationTimes(format.timezone);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const navigate = useNavigate();
  const chip = assetId ? <AssetChip code={assets.codeOf(assetId)} onShowEvery={onShowEvery} /> : undefined;
  return (
    <Section
      framed
      title={TITLE}
      id="standby-log-card"
      titleAside={chip}
      actions={<CardHeadEnd title={TITLE} help={logHelp()}>{canWrite && <ImportLink />}</CardHeadEnd>}
      attributes={{ 'data-testid': 'standby-log' }}
    >
      <DataTable
        caption="Standby log entries"
        columns={logColumns({ times, assets }, wide)}
        rows={records.rows}
        pager={records.pager}
        getRowKey={(r) => r.id}
        onRowClick={(r) => (r.eventId ? navigate(`/events/${r.eventId}`) : undefined)}
        canActivateRow={(r) => Boolean(r.eventId)}
        rowLabel={(r) => (r.eventId ? 'Open the stop' : '')}
        status={records.status}
        empty={{ title: 'No log entries in this window', text: 'No log entries in this window.' }}
      />
    </Section>
  );
}
