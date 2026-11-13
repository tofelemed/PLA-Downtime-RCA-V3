import { useFailureDictionary } from '@/api/v2/queries/failure-dictionary';
import type { BadActorReportView } from '@/api/v2/types/bad-actors';
import { DataTable } from '@/features/ux-kit/data-table';
import { humanize } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { failureModeText } from './bad-actor-model';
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

/**
 * The server's ranked items as they come (rank order is the server's); nothing is summed or re-sorted. From 640 px a
 * table that scrolls inside its own box when wider than the card; below it one stacked cell per row (ruling 21.13).
 */
export function BadActorTable({ report }: { report: BadActorReportView }) {
  const { number } = useNumberFormat();
  const modeName = useFailureModeName(report.groupBy === 'failure_mode');
  const wide = useMediaQuery('(min-width: 640px)', true);
  const context = { report, number, modeName };
  return (
    <DataTable
      caption="Bad actors"
      columns={wide ? wideColumns(context) : stackedColumns(context)}
      scrollable
      rows={report.items}
      getRowKey={(item) => item.key}
      empty={{ text: 'No approved loss or stops in this window.' }}
      density="compact"
    />
  );
}
