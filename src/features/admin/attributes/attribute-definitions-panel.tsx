import { Link, useNavigate } from 'react-router-dom';
import { useAttributeDefinitionsPage } from '@/api/v2/queries/administration-config';
import { ATTRIBUTE_ENTITY_TYPES, type AttributeDefinitionView, type AttributeEntityType } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageBand } from '@/features/ux-kit/band';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ATTRIBUTE_DATA_TYPE_LABELS, ATTRIBUTE_ENTITY_LABELS, ATTRIBUTE_SCOPE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon, UiIcon } from '@/lib/icons';
import { FilterSelect } from '../shared/filter-select';
import { useUrlFilters } from '../shared/use-url-filters';
import { attributesHelp } from './attributes-help';

const LEVEL_OPTIONS = ATTRIBUTE_ENTITY_TYPES.map((value) => ({ value, label: ATTRIBUTE_ENTITY_LABELS[value] }));
const DEFAULTS = { level: 'Unit' } as const;

const typeOf = (definition: AttributeDefinitionView) => labelOf(ATTRIBUTE_DATA_TYPE_LABELS, definition.dataType);
const requiredOf = (definition: AttributeDefinitionView) => (definition.isRequired ? 'Required' : 'Optional');
const scopeOf = (definition: AttributeDefinitionView) => labelOf(ATTRIBUTE_SCOPE_LABELS, definition.scope);

/** In use is the info tone with its glyph, Hidden neutral (design system §13 rule 5, page 62 ruling 11). */
function stateBadge(definition: AttributeDefinitionView) {
  const tone = definition.isActive ? 'info' : 'neutral';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {definition.isActive ? 'In use' : 'Hidden'}
    </StatusBadge>
  );
}

const WIDE_COLUMNS: ReadonlyArray<DataTableColumn<AttributeDefinitionView>> = [
  { id: 'name', header: 'Attribute', cell: (definition) => definition.displayName },
  { id: 'type', header: 'Type', cell: typeOf, nowrap: true },
  { id: 'required', header: 'Required', cell: requiredOf, nowrap: true },
  { id: 'scope', header: 'Applies to', cell: scopeOf, nowrap: true },
  { id: 'state', header: 'State', cell: stateBadge, nowrap: true },
  { id: 'open', header: <span className="sr-only">Open</span>, headerLabel: 'Open', cell: () => <UiIcon.next aria-hidden="true" className="h-4 w-4 text-muted-foreground" />, width: '2.5rem' },
];

/** One attribute on a phone: name and state; type · required; applies to (ruling 11). */
const NARROW_COLUMNS: ReadonlyArray<DataTableColumn<AttributeDefinitionView>> = [
  {
    id: 'attribute',
    header: 'Attribute',
    cell: (definition) => (
      <StackedCell
        testId="attribute-stacked-row"
        lines={[
          { parts: [definition.displayName], badge: stateBadge(definition), tone: 'strong' },
          { parts: [typeOf(definition), requiredOf(definition)] },
          { parts: [scopeOf(definition)], tone: 'muted' },
        ]}
      />
    ),
  },
];

function AddAttribute({ level }: { level: AttributeEntityType }) {
  return (
    <Button asChild>
      <Link to={`/admin/attributes/new?level=${encodeURIComponent(level)}`}>
        <ActionIcon.add aria-hidden="true" />
        Add attribute
      </Link>
    </Button>
  );
}

/**
 * Custom attribute definitions of one hierarchy level, in display order (Admin panel › Custom attributes, page 62
 * ruling 11): the level in the band, the list in one card. Master data links here (`/admin?tab=attributes&level=Unit`).
 */
export function AttributeDefinitionsPanel() {
  const navigate = useNavigate();
  const { canManageMasterData } = useCapabilities();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [values, setValues] = useUrlFilters(DEFAULTS);
  const level = values.level as AttributeEntityType;
  const definitions = useAttributeDefinitionsPage(level);
  return (
    <>
      <PageBand label="Custom attributes scope" testId="attributes-band">
        <FilterSelect label="Hierarchy level" className="sm:w-44" value={level} options={LEVEL_OPTIONS} onChange={(next) => setValues({ level: next })} />
      </PageBand>
      <Section framed title="Attribute list" actions={canManageMasterData ? <AddAttribute level={level} /> : undefined} help={attributesHelp()} attributes={{ 'data-testid': 'custom-attributes' }}>
        <DataTable
          caption={`Custom attributes of ${labelOf(ATTRIBUTE_ENTITY_LABELS, level).toLowerCase()}`}
          columns={wide ? WIDE_COLUMNS : NARROW_COLUMNS}
          rows={definitions.rows}
          getRowKey={(definition) => definition.id}
          pager={definitions.pager}
          status={definitions.status}
          density="compact"
          empty={{ title: 'No custom attributes', text: 'This level has no extra fields yet.' }}
          onRowClick={(definition) => navigate(`/admin/attributes/${definition.id}`)}
          rowLabel={(definition) => `Open attribute ${definition.displayName}`}
        />
      </Section>
    </>
  );
}
