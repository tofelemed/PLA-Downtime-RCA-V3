import { useCustomAttributes, type AttributeRecordType } from '../api/use-custom-attributes';
import { CustomAttributesSection } from './custom-attributes-section';

export interface RecordExtrasProps {
  entityType: AttributeRecordType;
  entityId: string;
  canWrite: boolean;
  /** opt-in: a card that has rows folds, closed */
  fold?: boolean;
}

/** One note instead of an empty card (owner rule, D27). */
function EmptyExtras({ entityType }: { entityType: AttributeRecordType }) {
  const records = entityType === 'Unit' ? 'units' : 'assets';
  return (
    <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground" data-testid="record-extras-empty">
      <p>{`No custom attributes are defined for ${records}.`}</p>
    </div>
  );
}

/**
 * Custom attributes of a unit or asset, one pattern on both record pages (owner D27, UI review 46.4): loaded and
 * empty → one note; otherwise the framed card (no "?", owner 14 Dec 2026). With `fold`, a card that has rows folds.
 * Nothing shows while it loads. The data source mappings card went with source mappings (P8 8.1d).
 */
export function RecordExtras({ entityType, entityId, canWrite, fold = false }: RecordExtrasProps) {
  const attributes = useCustomAttributes(entityType, entityId);
  if (attributes.isLoading) return null;
  const hasRows = (attributes.data?.length ?? 0) > 0;
  if (!attributes.isError && !hasRows) return <EmptyExtras entityType={entityType} />;
  return <CustomAttributesSection entityType={entityType} entityId={entityId} canWrite={canWrite} collapsible={fold && hasRows} />;
}
