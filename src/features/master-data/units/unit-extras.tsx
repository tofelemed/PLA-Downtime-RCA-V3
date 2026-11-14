import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCustomAttributes } from '../api/use-custom-attributes';
import { useSourceMappings } from '../api/use-source-mappings';
import { ConnectivityLink } from '../components/connectivity-link';
import { CustomAttributesSection } from '../components/custom-attributes-section';
import { SourceMappingsSection } from '../components/source-mappings-section';
import { UNIT_PAGE_NAME } from './unit-help';

export interface UnitExtrasProps {
  unitId: string;
  canWrite: boolean;
}

const BOTH_EMPTY = 'No custom attributes are defined for units, and no data source rule points at this unit.';

/** One note instead of two empty cards (owner rule), with "Connectivity ↗" for those who reach it. */
function EmptyExtras() {
  const { canReachIntegration } = useCapabilities();
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4 text-sm text-muted-foreground" data-testid="unit-extras-empty">
      <p>{BOTH_EMPTY}</p>
      {canReachIntegration && (
        <span className="ms-auto">
          <ConnectivityLink />
        </span>
      )}
    </div>
  );
}

/**
 * Custom attributes and data source mappings of the unit (page 46 rulings 9, 10), no longer folded: both lists read
 * once (the cards share the same queries); both loaded and empty → one note; otherwise two framed cards, each with its
 * help. Nothing shows while either loads.
 */
export function UnitExtras({ unitId, canWrite }: UnitExtrasProps) {
  const attributes = useCustomAttributes('Unit', unitId);
  const mappings = useSourceMappings(unitId);
  if (attributes.isLoading || mappings.status.isLoading) return null;
  const loaded = !attributes.isError && !mappings.status.isError;
  if (loaded && (attributes.data ?? []).length === 0 && mappings.rows.length === 0) return <EmptyExtras />;
  return (
    <>
      <CustomAttributesSection entityType="Unit" entityId={unitId} canWrite={canWrite} helpEyebrow={UNIT_PAGE_NAME} />
      <SourceMappingsSection targetId={unitId} helpEyebrow={UNIT_PAGE_NAME} />
    </>
  );
}
