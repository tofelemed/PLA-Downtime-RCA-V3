import { DICTIONARY_KIND_LABELS, type FailureDictionaryEntryView } from '@/api/v2/types/failure-dictionary';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { NameCell, RetireButton } from './dictionary-cells';

type Column = DataTableColumn<FailureDictionaryEntryView>;
type Entry = FailureDictionaryEntryView;

export interface DictionaryColumnContext {
  /** dictionary writers get a Retire button per row */
  canWrite: boolean;
  onRetire: (entry: Entry) => void;
}

/** "Every class", or "Not applicable" on a class entry (page 50 ruling 13). */
const classText = (entry: Entry) => (entry.kind === 'equipment_class' ? 'Not applicable' : entry.equipmentClass || 'Every class');
/** The wide table says "Not set" under its heading; the phone line, without the heading, names the fact (UI review 50.3). */
const detailText = (entry: Entry, absent = 'Not set') => (entry.assetTypes.length ? entry.assetTypes.join(', ') : (entry.category ?? absent));
const codeCell = (entry: Entry) => <span className="font-mono">{entry.code}</span>;

/** List · Equipment class · Code · Name · Asset types / category, then Retire for writers (owner 14 Dec 2026: the important columns). */
function wideColumns({ canWrite, onRetire }: DictionaryColumnContext): Column[] {
  return [
    { id: 'kind', header: 'List', cell: (e) => DICTIONARY_KIND_LABELS[e.kind], nowrap: true },
    { id: 'class', header: 'Equipment class', cell: classText },
    { id: 'code', header: 'Code', cell: codeCell, nowrap: true },
    { id: 'name', header: 'Name', cell: (e) => <NameCell entry={e} /> },
    { id: 'detail', header: 'Asset types / category', cell: (e) => detailText(e) },
    ...(canWrite ? [{ id: 'actions', header: '', headerLabel: 'Actions', align: 'right' as const, cell: (e: Entry) => <RetireButton entry={e} onRetire={onRetire} /> }] : []),
  ];
}

/** Below 640 px one stacked column (ruling 33): "GEARBOX · Maintainable item", the name, "EXTRUDER · asset types", Retire. */
function stackedColumns({ canWrite, onRetire }: DictionaryColumnContext): Column[] {
  const cell = (e: Entry) => (
    <StackedCell
      testId="dictionary-stacked"
      lines={[
        { parts: [codeCell(e), DICTIONARY_KIND_LABELS[e.kind]] },
        { parts: [<NameCell key="name" entry={e} />] },
        { parts: [classText(e), detailText(e, 'Asset types not set')], tone: 'muted' },
      ]}
      action={canWrite ? <RetireButton entry={e} onRetire={onRetire} /> : undefined}
    />
  );
  return [{ id: 'entry', header: 'Entry', cell }];
}

/** The dictionary's columns: the wide table from 640 px, one stacked column below (no sideways scroll at 390). */
export function dictionaryColumns(context: DictionaryColumnContext, wide: boolean): Column[] {
  return wide ? wideColumns(context) : stackedColumns(context);
}
