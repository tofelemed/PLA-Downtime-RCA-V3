import { Link, useNavigate } from 'react-router-dom';
import { useAttributeDefinitionsPage } from '@/api/v2/queries/administration-config';
import { ATTRIBUTE_ENTITY_TYPES, type AttributeDefinitionView, type AttributeEntityType } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ATTRIBUTE_DATA_TYPE_LABELS, ATTRIBUTE_ENTITY_LABELS, ATTRIBUTE_SCOPE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { FilterSelect } from '../shared/filter-select';
import { useUrlFilters } from '../shared/use-url-filters';
import { AttributeStateBadge } from './attribute-state-badge';
import { attributesHelp } from './attributes-help';

const LEVEL_OPTIONS = ATTRIBUTE_ENTITY_TYPES.map((value) => ({ value, label: ATTRIBUTE_ENTITY_LABELS[value] }));
const DEFAULTS = { level: 'Unit' } as const;

const typeOf = (definition: AttributeDefinitionView) => labelOf(ATTRIBUTE_DATA_TYPE_LABELS, definition.dataType);
const requiredOf = (definition: AttributeDefinitionView) => (definition.isRequired ? 'Required' : 'Optional');
const scopeOf = (definition: AttributeDefinitionView) => labelOf(ATTRIBUTE_SCOPE_LABELS, definition.scope);
const stateBadge = (definition: AttributeDefinitionView) => <AttributeStateBadge active={definition.isActive} />;

/** One value per cell (owner 14 Dec 2026): the display name, its internal name, type, required, where it applies, state. */
const WIDE_COLUMNS: ReadonlyArray<DataTableColumn<AttributeDefinitionView>> = [
  { id: 'name', header: 'Attribute', cell: (definition) => definition.displayName },
  { id: 'key', header: 'Internal name', cell: (definition) => <span className="font-mono">{definition.name}</span>, nowrap: true },
  { id: 'type', header: 'Type', cell: typeOf, nowrap: true },
  { id: 'required', header: 'Required', cell: requiredOf, nowrap: true },
  { id: 'scope', header: 'Applies to', cell: scopeOf, nowrap: true },
  { id: 'state', header: 'State', cell: stateBadge, nowrap: true },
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

/** "New attribute" at the right end of the list card's head (small, primary, master-data writers). */
function NewAttribute({ level }: { level: AttributeEntityType }) {
  return (
    <Button asChild size="sm">
      <Link to={`/admin/attributes/new?level=${encodeURIComponent(level)}`}>
        <ActionIcon.add aria-hidden="true" />
        New attribute
      </Link>
    </Button>
  );
}

/**
 * Admin panel › Custom attributes (owner 14 Dec 2026): one card, the hierarchy level as the filter in its head (left,
 * in the URL), "New attribute" at its right end; the level's definitions in display order, the whole row opening the
 * attribute. Master data links here (`/admin?tab=attributes&level=Unit`).
 */
export function AttributeDefinitionsPanel() {
  const navigate = useNavigate();
  const { canManageMasterData } = useCapabilities();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [values, setValues] = useUrlFilters(DEFAULTS);
  const level = values.level as AttributeEntityType;
  const definitions = useAttributeDefinitionsPage(level);
  const filter = <FilterSelect label="Hierarchy level" className="sm:w-auto" value={level} options={LEVEL_OPTIONS} onChange={(next) => setValues({ level: next })} />;
  return (
    <Section framed title="Attribute list" filters={filter} actions={canManageMasterData ? <NewAttribute level={level} /> : undefined} help={attributesHelp()} attributes={{ 'data-testid': 'custom-attributes' }}>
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
  );
}
