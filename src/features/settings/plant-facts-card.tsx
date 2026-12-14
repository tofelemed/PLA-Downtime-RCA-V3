import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { plantEditPath } from '@/features/admin/plants/hierarchy-columns';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { CardEditButton } from './card-edit-button';
import { FactList } from './fact-list';
import { useActingTenant } from './use-tenant-display-settings';

const NO_ZONE = 'No plant time zone is set; times show in UTC.';
const CANNOT_EDIT = 'Only a super administrator or the organization’s administrator can edit this plant.';

/** The plant's zone; "Loading…" while the plant clock loads, never the fallback shown as the plant's (1.9 review fix 10). */
function ZoneValue({ zone }: { zone: ReturnType<typeof usePlantTimezone> }) {
  return <span data-testid="plant-timezone">{zone.source === 'loading' ? 'Loading…' : zone.timezone}</span>;
}

/**
 * Plant settings › Plant (owner 14 Dec 2026): organization, code and time zone as label/value rows; "Edit" opens the
 * plant's edit page (name, description, time zone) for who may edit it; a plant without a time zone is the card's "!".
 */
export function PlantFactsCard() {
  const tenant = useActingTenant();
  const tenantId = useV2TenantId();
  const zone = usePlantTimezone();
  const { canManagePlants } = useCapabilities();
  const mayEdit = canManagePlants && Boolean(tenant.data?.canEdit);
  const edit = tenantId ? <CardEditButton label="Edit plant" blockedReason={mayEdit ? null : CANNOT_EDIT} to={`${plantEditPath(tenantId)}?from=settings`} /> : undefined;
  const notice = zone.source === 'utc-fallback' ? <WarnGlyph text={NO_ZONE} testId="plant-notice" /> : undefined;
  return (
    <Section framed id="plant" title="Plant" titleAside={notice} actions={edit}>
      <FactList
        facts={[
          ['Organization', tenant.data?.organizationName || 'Not set'],
          ['Code', tenant.data?.code || 'Not set'],
          ['Time zone', <ZoneValue key="zone" zone={zone} />],
        ]}
      />
    </Section>
  );
}
