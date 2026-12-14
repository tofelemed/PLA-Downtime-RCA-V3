import { useNavigate } from 'react-router-dom';
import { useFailureDictionary } from '@/api/v2/queries/failure-dictionary';
import { useCapabilities } from '@/features/auth/use-capabilities';
import type { BadActorReportView } from '@/api/v2/types/bad-actors';
import { DataTable } from '@/features/ux-kit/data-table';
import { humanize } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { badActorEventsHref, failureModeText } from './bad-actor-model';
import { stackedColumns, wideColumns } from './bad-actor-columns';

type ModeName = (identity: string | null) => string;

/**
 * The failure mode in words (QA PLA M5): the dictionary name of a `mode:<code>` identity (codes are matched
 * case-insensitively, as the server normalizes them), else the humanized text; never the raw key.
 */
function useFailureModeName(enabled: boolean): ModeName {
  const { entries } = useFailureDictionary(enabled);
  return (identity) => {
    if (!identity?.startsWith('mode:')) return failureModeText(identity);
    const code = failureModeText(identity);
    const entry = entries.find((e) => e.kind === 'failure_mode' && e.code.trim().toLowerCase() === code);
    return entry?.name ?? humanize(code);
  };
}

export interface BadActorTableProps {
  report: BadActorReportView;
  /** `canViewMoney`: the value column only for money roles (default true) */
  withMoney?: boolean;
}

/**
 * The server's ranked items as they come (rank order is the server's); nothing is summed or re-sorted. The shared table
 * (owner 14 Dec 2026): the whole row opens the asset's unplanned stops of the review window, the asset's name being the
 * keyboard path; from 640 px a table that scrolls inside its own box, below it one stacked cell per row (ruling 21.13).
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
      scrollable
      rows={report.items}
      getRowKey={(item) => item.key}
      empty={{ text: 'No approved loss or stops in this window.' }}
      density="compact"
      onRowClick={(item) => navigate(badActorEventsHref(item, report))}
      rowsHaveLink
    />
  );
}
