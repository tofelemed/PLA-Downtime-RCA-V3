import { useMemo, type ReactNode } from 'react';
import { useCodeList, useCodeVersions } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { FAILURE_GROUP_KIND_LABELS, labelOf } from '@/features/ux-kit/labels';
import { OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels/event-labels';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { usePlantDates } from '../hooks/use-plant-dates';
import { codeVersionsHelp } from '../model/codes-help';
import { snapshotLabel, versionTimeline, type SnapshotChange, type VersionEntry } from '../model/version-diff';

export interface CodeVersionsProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
}

type Value = SnapshotChange['before'];
type Column = DataTableColumn<VersionEntry>;

/** A snapshot value as text: codes by their code, enum values by their label, never an id. */
function useValueText(library: CodeLibraryPath) {
  const own = useCodeList(library, { includeRetired: true });
  const impacts = useCodeList('impact-codes', { includeRetired: true });
  return (key: string, value: Value): string => {
    if (value === null || value === undefined || value === '') return 'Not set';
    const text = String(value);
    if (key === 'parentId') return own.items.find((entry) => entry.id === text)?.code ?? 'Another code';
    if (key === 'defaults.impactCodeId') return impacts.items.find((entry) => entry.id === text)?.code ?? 'Another impact code';
    if (key === 'defaults.oeeComponent') return labelOf(OEE_COMPONENT_LABELS, text);
    if (key === 'defaults.scheduleClass') return labelOf(SCHEDULE_CLASS_LABELS, text);
    if (key === 'groupKind') return labelOf(FAILURE_GROUP_KIND_LABELS, text);
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    return text;
  };
}

function Changes({ entry, show }: { entry: VersionEntry; show: (key: string, value: Value) => string }) {
  if (entry.changes.length === 0) return <span className="text-muted-foreground">Only the validity changed.</span>;
  return (
    <ul className="space-y-0.5 text-sm" data-version={entry.version}>
      {entry.changes.map((change) => (
        <li key={change.key} data-testid="version-change" data-key={change.key}>
          {snapshotLabel(change.key)}: <span className="text-muted-foreground line-through">{show(change.key, change.before)}</span> → {show(change.key, change.after)}
        </li>
      ))}
    </ul>
  );
}

const versionCell = (entry: VersionEntry): ReactNode => (
  <span className="inline-flex flex-wrap items-center gap-1.5" data-testid="code-version" data-version={entry.version}>
    Version {entry.version}
    {entry.inForce && <InForceBadge />}
  </span>
);

interface ColumnInput {
  validity: (entry: VersionEntry) => string;
  who: (entry: VersionEntry) => string;
  changes: (entry: VersionEntry) => ReactNode;
}

/** Version · Valid · By · What changed (Ask 50.2); one stacked column below 640 px (ruling 22). */
function columnsOf({ validity, who, changes }: ColumnInput, wide: boolean): Column[] {
  if (!wide) {
    const cell = (entry: VersionEntry) => <StackedCell lines={[{ parts: [versionCell(entry)], tone: 'strong' }, { parts: [validity(entry), who(entry)], tone: 'muted' }, { parts: [changes(entry)] }]} />;
    return [{ id: 'version', header: 'Version', cell }];
  }
  return [
    { id: 'version', header: 'Version', nowrap: true, cell: versionCell },
    { id: 'valid', header: 'Valid', nowrap: true, cell: validity },
    { id: 'by', header: 'By', cell: who },
    { id: 'changes', header: 'What changed', cell: changes },
  ];
}

/** Version history of a code, newest first, each with who saved it and what changed (page 50 rulings 9, 22; X-4). */
export function CodeVersions({ library, code }: CodeVersionsProps) {
  const versions = useCodeVersions(library, code.id);
  const dates = usePlantDates();
  const show = useValueText(library);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const entries = useMemo(() => versionTimeline(versions.data ?? []), [versions.data]);
  const users = useUserNames(entries.map((entry) => entry.createdBy));
  const input: ColumnInput = {
    validity: (entry) => dates.shortValidity(entry.effectiveFrom, entry.effectiveTo),
    who: (entry) => (entry.createdBy ? users.nameOf(entry.createdBy) : 'Not recorded'),
    changes: (entry) => <Changes entry={entry} show={show} />,
  };
  return (
    <Section framed title="Version history" help={codeVersionsHelp(library)} attributes={{ 'data-testid': 'code-versions' }}>
      <DataTable
        caption={`Versions of ${code.code}`}
        columns={columnsOf(input, wide)}
        rows={entries}
        getRowKey={(entry) => String(entry.version)}
        status={{ isLoading: versions.isLoading, isError: versions.isError, error: versions.error, onRetry: () => void versions.refetch() }}
        empty={{ title: 'No versions recorded yet', text: 'The first change records a baseline.' }}
      />
    </Section>
  );
}
