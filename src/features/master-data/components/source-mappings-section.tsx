import type { SourceMappingView } from '@/api/v2/types/integration-mappings';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, MATCH_KIND_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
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

const COLUMNS: DataTableColumn<SourceMappingView>[] = [
  { id: 'system', header: 'Source system', cell: (mapping) => <StatusBadge tone="neutral">{mapping.sourceSystem}</StatusBadge>, nowrap: true },
  { id: 'kind', header: 'Matched by', cell: (mapping) => labelOf(MATCH_KIND_LABELS, mapping.matchKind) },
  { id: 'value', header: 'Source value', cell: (mapping) => <span className="break-all font-mono text-xs">{mapping.matchValue}</span> },
  { id: 'state', header: 'State', cell: (mapping) => <MappingState active={mapping.isActive} /> },
];

export interface SourceMappingsSectionProps {
  targetId: string;
  /** opt-in: the card folds (closed unless `defaultOpen`); framed and open by default (page 46 ruling 9) */
  collapsible?: boolean;
  /** with `collapsible` only */
  defaultOpen?: boolean;
  /** the record page's own name, read above the help's title ("Production unit") */
  helpEyebrow?: string;
  /** opt-in: the record page's own help instead of the shared one (the asset page, page 47 ruling 14) */
  help?: CardHelpContent;
}

/**
 * Which data-source rules point at this unit or asset (PI AF bindings included) — the v2 replacement of the v1 "PI
 * bound" badge, read-only here: a framed card with its help and "Connectivity ↗" for super administrators.
 */
export function SourceMappingsSection({ targetId, collapsible = false, defaultOpen, helpEyebrow, help }: SourceMappingsSectionProps) {
  const { canReachIntegration } = useCapabilities();
  const mappings = useSourceMappings(targetId);
  return (
    <Section
      framed
      title="Data source mappings"
      collapsible={collapsible}
      defaultOpen={collapsible ? (defaultOpen ?? false) : undefined}
      help={help ?? sourceMappingsHelp(helpEyebrow)}
      actions={canReachIntegration ? <ConnectivityLink /> : undefined}
    >
      <DataTable
        caption="Data source mappings"
        columns={COLUMNS}
        rows={mappings.rows}
        getRowKey={(mapping) => mapping.id}
        pager={mappings.pager}
        status={mappings.status}
        empty={{ title: 'No mappings', text: 'No data source rule points at this record.' }}
      />
    </Section>
  );
}
