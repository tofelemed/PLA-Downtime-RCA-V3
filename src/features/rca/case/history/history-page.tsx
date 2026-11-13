import { useRcaHistoryPage } from '@/api/v2/queries/rca-cases';
import { ListPager } from '@/features/ux-kit/data-table';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { historyTotalOf, withTotal } from '../../model/history-pager';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { CaseRecordTable, type CaseRecordColumn } from '../components/case-record-table';
import { HISTORY_HELP } from './history-help';
import { HistoryEntryItem } from './history-entry-item';
import { useHistoryResolvers } from './use-history-resolvers';

const COLUMNS: readonly CaseRecordColumn[] = [
  { id: 'when', header: 'When', width: '10rem' },
  { id: 'by', header: 'By', width: '11rem' },
  { id: 'change', header: 'Change' },
];

/** Below 640 px one column: each entry stacks "when · by" above the change (ruling 42, X16). */
const STACKED_COLUMNS: readonly CaseRecordColumn[] = [{ id: 'change', header: 'Change' }];

/**
 * `/rca/:caseId/history`: who changed what on the case and its actions, links, analyses and causes (read-only), in the
 * short plant form, with the entities and fields in words (page 19 ruling 42).
 */
export function HistoryPage() {
  const { rca } = useCaseWorkspace();
  const { rows, pager: keysetPager, status, query } = useRcaHistoryPage(rca.id);
  const pager = withTotal(keysetPager, historyTotalOf(query.data?.pages));
  const resolve = useHistoryResolvers();
  const { shortDateTime } = useRcaFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const state = dataStateOf(status, { isEmpty: rows.length === 0 });
  return (
    <CaseCard title="History" help={HISTORY_HELP}>
      <DataState state={state} error={status.error} onRetry={status.onRetry} detail="No changes recorded yet.">
        <CaseRecordTable caption="History of this investigation" columns={wide ? COLUMNS : STACKED_COLUMNS} testId="history-list" busy={status.isRefreshing}>
          {rows.map((entry) => (
            <HistoryEntryItem key={entry.id} entry={entry} resolve={resolve} when={shortDateTime(entry.at)} stacked={!wide} />
          ))}
        </CaseRecordTable>
      </DataState>
      <ListPager pager={pager} label="History pages" />
    </CaseCard>
  );
}
