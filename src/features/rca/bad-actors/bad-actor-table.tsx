import { useNavigate } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import type { BadActorReportView } from '@/api/v2/types/bad-actors';
import { DataTable } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { badActorEventsHref } from './bad-actor-model';
import { stackedColumns, wideColumns } from './bad-actor-columns';
import { useFailureModeName } from './use-failure-mode-name';

export interface BadActorTableProps {
  report: BadActorReportView;
  /** `canViewMoney`: the value column only for money roles (default true) */
  withMoney?: boolean;
}

/**
 * The server's ranked items as they come (rank order is the server's); nothing is summed or re-sorted. The shared table
 * (owner 14 Dec 2026): the whole row opens the asset's unplanned stops of the review window, the asset's name being the
 * keyboard path; from 640 px a table that fits its card from 1366 px (owner 16 Dec 2026), below 640 px one stacked cell
 * per row (ruling 21.13).
 */
export function BadActorTable({ report, withMoney = true }: BadActorTableProps) {
  const { number } = useNumberFormat();
  const navigate = useNavigate();
  const modeName = useFailureModeName(report.groupBy === 'failure_mode');
  const wide = useMediaQuery('(min-width: 640px)', true);
  const { canWriteRca } = useCapabilities();
  const context = { report, number, modeName, withMoney, withStart: canWriteRca };
  return (
    <DataTable
      caption="Bad actors"
      columns={wide ? wideColumns(context) : stackedColumns(context)}
      rows={report.items}
      getRowKey={(item) => item.key}
      empty={{ text: 'No approved loss or stops in this window.' }}
      density="compact"
      onRowClick={(item) => navigate(badActorEventsHref(item, report))}
      rowsHaveLink
    />
  );
}
