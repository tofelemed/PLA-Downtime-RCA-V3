import type { SourceMappingView } from '@/api/v2/types/integration-mappings';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, MATCH_KIND_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useSourceMappings } from '../api/use-source-mappings';
import { ConnectivityLink } from './connectivity-link';
import { sourceMappingsHelp } from './record-extras-help';

/** "Active" / "Inactive" in the master-data record tones: Active info with its glyph, Inactive neutral (§13 rule 5). */
function MappingState({ active }: { active: boolean }) {
  const tone = active ? 'info' : 'neutral';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {active ? 'Active' : 'Inactive'}
    </StatusBadge>
  );
}

const systemOf = (mapping: SourceMappingView) => <StatusBadge tone="neutral">{mapping.sourceSystem}</StatusBadge>;
const matchedBy = (mapping: SourceMappingView) => labelOf(MATCH_KIND_LABELS, mapping.matchKind);
/** monospace; a long path breaks at its separators first, then anywhere (UI review 46.2: never mid-word first) */
const valueOf = (mapping: SourceMappingView) => <span className="font-mono text-xs [overflow-wrap:anywhere]">{mapping.matchValue}</span>;

const WIDE: DataTableColumn<SourceMappingView>[] = [
  { id: 'system', header: 'Source system', cell: systemOf, nowrap: true },
  { id: 'kind', header: 'Matched by', cell: matchedBy },
  { id: 'value', header: 'Source value', cell: valueOf },
  { id: 'state', header: 'State', cell: (mapping) => <MappingState active={mapping.isActive} /> },
];

/** Below 640 px one stacked column (UI review 46.2): the source system and State, "Matched by", the source value. */
const STACKED: DataTableColumn<SourceMappingView>[] = [
  {
    id: 'mapping',
    header: 'Mapping',
    cell: (mapping) => <StackedCell lines={[{ parts: [systemOf(mapping)], badge: <MappingState active={mapping.isActive} /> }, { parts: [matchedBy(mapping)], tone: 'muted' }, { parts: [valueOf(mapping)] }]} />,
  },
];

export interface SourceMappingsSectionProps {
  targetId: string;
  /** what the record is ("unit", "asset"): the empty line reads "No data source rule points at this unit." */
  noun?: string;
  /** opt-in: the card folds, closed (the asset page when the card has rows); framed and open by default (page 46 ruling 9) */
  collapsible?: boolean;
  /** the record page's own name, read above the help's title ("Production unit") */
  helpEyebrow?: string;
  /** opt-in: the record page's own help instead of the shared one (the asset page, page 47 ruling 14) */
  help?: CardHelpContent;
}

/**
 * Which data-source rules point at this unit or asset (PI AF bindings included) — the v2 replacement of the v1 "PI
 * bound" badge, read-only here: a framed card with its help and "Connectivity ↗" for super administrators. Loaded and
 * empty, its body is one muted line (UI review 46.3).
 */
export function SourceMappingsSection({ targetId, noun = 'record', collapsible = false, helpEyebrow, help }: SourceMappingsSectionProps) {
  const { canReachIntegration } = useCapabilities();
  const mappings = useSourceMappings(targetId);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const empty = !mappings.status.isLoading && !mappings.status.isError && mappings.rows.length === 0;
  return (
    <Section
      framed
      title="Data source mappings"
      collapsible={collapsible}
      defaultOpen={collapsible ? false : undefined}
      help={help ?? sourceMappingsHelp(helpEyebrow)}
      actions={canReachIntegration ? <ConnectivityLink /> : undefined}
    >
      {empty ? (
        <p className="text-sm text-muted-foreground">{`No data source rule points at this ${noun}.`}</p>
      ) : (
        <DataTable caption="Data source mappings" columns={wide ? WIDE : STACKED} rows={mappings.rows} getRowKey={(mapping) => mapping.id} pager={mappings.pager} status={mappings.status} />
      )}
    </Section>
  );
}
