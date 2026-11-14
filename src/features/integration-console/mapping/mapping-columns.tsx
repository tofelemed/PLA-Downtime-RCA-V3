import type { SourceMappingView } from '@/api/v2/types/integration-mappings';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, MAPPING_TARGET_LABELS, MATCH_KIND_LABELS } from '@/features/ux-kit/labels';
import { InactiveBadge, ValueLink } from './mapping-cells';

export interface MappingNames {
  wide: boolean;
  targetName: (rule: SourceMappingView) => string;
  connectionName: (id: string | null) => string;
}

/** "Unit · HDPE Extruder 1": the target kind and its name. */
export const targetOf = (rule: SourceMappingView, names: Pick<MappingNames, 'targetName'>) => `${labelOf(MAPPING_TARGET_LABELS, rule.targetType)} · ${names.targetName(rule)}`;

function wideColumns(names: MappingNames): DataTableColumn<SourceMappingView>[] {
  return [
    { id: 'value', header: 'Source value', cell: (rule) => <ValueLink rule={rule} /> },
    { id: 'kind', header: 'Match', nowrap: true, cell: (rule) => labelOf(MATCH_KIND_LABELS, rule.matchKind) },
    { id: 'target', header: 'Maps to', cell: (rule) => <span>{targetOf(rule, names)}</span> },
    { id: 'connection', header: 'Connection', cell: (rule) => <span>{names.connectionName(rule.connectionId)}</span> },
    { id: 'precedence', header: 'Precedence', align: 'right', nowrap: true, cell: (rule) => rule.precedence },
    {
      id: 'version',
      header: 'Version',
      nowrap: true,
      cell: (rule) => (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          {`Version ${rule.version}`}
          {!rule.isActive && <InactiveBadge />}
        </span>
      ),
    },
  ];
}

/** One stacked phone row: value and Inactive · match → target · connection · precedence and version. */
function stackedColumn(names: MappingNames): DataTableColumn<SourceMappingView> {
  const cell = (rule: SourceMappingView) => (
    <StackedCell
      lines={[
        { parts: [<ValueLink key="value" rule={rule} />], badge: rule.isActive ? undefined : <InactiveBadge />, tone: 'strong' },
        { parts: [`${labelOf(MATCH_KIND_LABELS, rule.matchKind)} → ${targetOf(rule, names)}`] },
        { parts: [names.connectionName(rule.connectionId)], tone: 'muted' },
        { parts: [`Precedence ${rule.precedence}`, `Version ${rule.version}`], tone: 'muted', keepWhole: true },
      ]}
    />
  );
  return { id: 'value', header: 'Source value', cell };
}

/**
 * The source mapping list's columns (page 56 rulings 10, 12): Source value (mono link) · Match · Maps to · Connection ·
 * Precedence · Version from 640 px; one stacked column below.
 */
export function mappingColumns(names: MappingNames): DataTableColumn<SourceMappingView>[] {
  return names.wide ? wideColumns(names) : [stackedColumn(names)];
}
