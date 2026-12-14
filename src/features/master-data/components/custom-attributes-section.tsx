import { useState } from 'react';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { friendlyToastContent } from '@/features/ux-kit/errors';
import { IconButton } from '@/features/ux-kit/icon-button';
import { Section } from '@/features/ux-kit/page-layout';
import { useToast } from '@/hooks/use-toast';
import { formatOperationalDate, useCalendarPreference } from '@/lib/dates';
import { ActionIcon } from '@/lib/icons';
import type { AttributeDefinitionView } from '@/api/v2/types/administration';
import { useCustomAttributes, useSetCustomAttribute, type AttributeRecordType, type AttributeRow } from '../api/use-custom-attributes';
import { AttributeValueDialog } from './attribute-value-dialog';

export interface CustomAttributesSectionProps {
  entityType: AttributeRecordType;
  entityId: string;
  canWrite: boolean;
  /** opt-in: the card folds, closed; framed and open by default (page 46 ruling 9) */
  collapsible?: boolean;
}

function useDisplayValue() {
  const pref = useCalendarPreference();
  return (definition: AttributeDefinitionView, value: string): string => {
    if (!value) return 'Not set';
    if (definition.dataType === 'boolean') return value === 'true' ? 'Yes' : 'No';
    if (definition.dataType === 'date') return formatOperationalDate(value.slice(0, 10), pref);
    return value;
  };
}

/** Attribute · Value, and for writers the edit button of each row. */
function useAttributeColumns(canWrite: boolean, onEdit: (row: AttributeRow) => void): DataTableColumn<AttributeRow>[] {
  const display = useDisplayValue();
  const columns: DataTableColumn<AttributeRow>[] = [
    { id: 'name', header: 'Attribute', cell: (row) => row.definition.displayName },
    { id: 'value', header: 'Value', cell: (row) => display(row.definition, row.value) },
  ];
  if (!canWrite) return columns;
  return [
    ...columns,
    {
      id: 'edit',
      header: '',
      headerLabel: 'Actions',
      align: 'right',
      cell: (row) => <IconButton icon={ActionIcon.edit} label={`Edit ${row.definition.displayName}`} onClick={() => onEdit(row)} />,
    },
  ];
}

interface AttributesBodyProps {
  entityType: AttributeRecordType;
  attributes: ReturnType<typeof useCustomAttributes>;
  columns: DataTableColumn<AttributeRow>[];
}

/** The rows, or, loaded and empty, one muted line with no empty-state block (UI review 46.3). */
function AttributesBody({ entityType, attributes, columns }: AttributesBodyProps) {
  const rows = attributes.data ?? [];
  if (!attributes.isLoading && !attributes.isError && rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{`No custom attribute is defined for ${entityType === 'Unit' ? 'units' : 'assets'}.`}</p>;
  }
  return (
    <DataTable
      caption="Custom attributes"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.definition.id}
      status={{ isLoading: attributes.isLoading, isError: attributes.isError, error: attributes.error, onRetry: () => void attributes.refetch() }}
    />
  );
}

/**
 * Plant-defined extra fields of a unit or asset (custom attributes): their values, editable by master-data
 * writers one at a time (the row's small edit button opens a one-field dialog), in a framed card. Which attributes exist
 * is managed with the attribute definitions.
 */
export function CustomAttributesSection({ entityType, entityId, canWrite, collapsible = false }: CustomAttributesSectionProps) {
  const { toast } = useToast();
  const attributes = useCustomAttributes(entityType, entityId);
  const setValue = useSetCustomAttribute(entityType, entityId);
  const [editing, setEditing] = useState<AttributeRow | null>(null);
  const columns = useAttributeColumns(canWrite, setEditing);
  const save = (value: string) =>
    setValue.mutateAsync({ definitionId: editing?.definition.id ?? '', value }).catch((error: unknown) => {
      toast({ ...friendlyToastContent(error), variant: 'destructive' });
      throw error;
    });
  return (
    <Section
      framed
      title="Custom attributes"
      collapsible={collapsible}
      defaultOpen={collapsible ? false : undefined}
    >
      <AttributesBody entityType={entityType} attributes={attributes} columns={columns} />
      {editing && (
        <AttributeValueDialog
          definition={editing.definition}
          value={editing.value}
          saving={setValue.isPending}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </Section>
  );
}
