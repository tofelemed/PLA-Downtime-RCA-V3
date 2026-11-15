import { useCapabilities } from '@/features/auth/use-capabilities';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { useCustomAttributes, type AttributeRecordType } from '../api/use-custom-attributes';
import { useSourceMappings } from '../api/use-source-mappings';
import { ConnectivityLink } from './connectivity-link';
import { CustomAttributesSection } from './custom-attributes-section';
import { SourceMappingsSection } from './source-mappings-section';

/** The record page's own helps (the asset page), or its name read above the shared helps (the unit page). */
export interface RecordExtrasHelps {
  eyebrow?: string;
  attributes?: CardHelpContent;
  mappings?: CardHelpContent;
}

export interface RecordExtrasProps {
  entityType: AttributeRecordType;
  entityId: string;
  canWrite: boolean;
  /** opt-in (the asset page): a card that has rows folds, closed; a card without rows stays open with its one line */
  fold?: boolean;
  helps?: RecordExtrasHelps;
}

/** "unit" / "asset" and their plurals, for the note and the empty lines. */
function recordNoun(entityType: AttributeRecordType): { one: string; many: string } {
  return entityType === 'Unit' ? { one: 'unit', many: 'units' } : { one: 'asset', many: 'assets' };
}

/** One note instead of two empty cards (owner rule, D27), with "Connectivity ↗" for those who reach it. */
function EmptyExtras({ entityType }: { entityType: AttributeRecordType }) {
  const { canReachIntegration } = useCapabilities();
  const noun = recordNoun(entityType);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4 text-sm text-muted-foreground" data-testid="record-extras-empty">
      <p>{`No custom attributes are defined for ${noun.many}, and no data source rule points at this ${noun.one}.`}</p>
      {canReachIntegration && (
        <span className="ms-auto">
          <ConnectivityLink />
        </span>
      )}
    </div>
  );
}

/**
 * Custom attributes and data source mappings of a unit or asset, one pattern on both record pages (owner D27, UI review
 * 46.4): both lists read once (the cards share the same queries); both loaded and empty → one note; otherwise two framed
 * cards, each with its help, an empty one reading one line. With `fold`, only a card that has rows folds. Nothing shows
 * while either loads.
 */
/** Which of the two lists has rows, and whether both loaded empty; null while either loads. */
function useExtrasRows(entityType: AttributeRecordType, entityId: string) {
  const attributes = useCustomAttributes(entityType, entityId);
  const mappings = useSourceMappings(entityId);
  if (attributes.isLoading || mappings.status.isLoading) return null;
  const attributeRows = attributes.data?.length ?? 0;
  const failed = attributes.isError || mappings.status.isError === true;
  return { attributes: attributeRows > 0, mappings: mappings.rows.length > 0, failed };
}

export function RecordExtras({ entityType, entityId, canWrite, fold = false, helps = {} }: RecordExtrasProps) {
  const rows = useExtrasRows(entityType, entityId);
  if (!rows) return null;
  if (!rows.failed && !rows.attributes && !rows.mappings) return <EmptyExtras entityType={entityType} />;
  return (
    <>
      <CustomAttributesSection entityType={entityType} entityId={entityId} canWrite={canWrite} helpEyebrow={helps.eyebrow} help={helps.attributes} collapsible={fold && rows.attributes} />
      <SourceMappingsSection targetId={entityId} noun={recordNoun(entityType).one} helpEyebrow={helps.eyebrow} help={helps.mappings} collapsible={fold && rows.mappings} />
    </>
  );
}
