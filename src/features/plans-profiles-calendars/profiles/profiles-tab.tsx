import { useNavigate } from 'react-router-dom';
import { DataTable } from '@/features/ux-kit/data-table';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { TableCard } from '../components/table-card';
import { profilesHelp } from '../model/profiles-help';
import { ProfileActions } from './profiles-header-actions';
import { usePagedProfiles } from '../hooks/use-profile-reads';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useSearchParam, useUnitParam } from '../hooks/use-unit-param';
import { profileListColumns } from './profile-list-columns';
import { ProfilesFilters } from './profiles-filters';

/**
 * Production profiles: what a unit can make of a product, with effective-dated rates and valuation rates.
 * 20 per page; a row opens the profile at `/planning/profiles/:profileId`. The card head (owner 14 Dec 2026) holds the
 * unit and product filters on the left (in the URL) and the "?", "Import rates" and "New profile" at the right; every
 * sub-page link carries this address (`?back=`), so the parent link returns to the list as it was. Below 640 px the rows
 * stack (ruling 25).
 */
export function ProfilesTab() {
  const refs = usePlanningRefs();
  const navigate = useNavigate();
  const [unitId] = useUnitParam();
  const [productId] = useSearchParam('productId');
  const here = useCurrentAddress();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const profiles = usePagedProfiles({ unitId, productId });
  return (
    <div data-testid="profiles-tab">
      <TableCard title="Profiles" filters={<ProfilesFilters tab="profiles" refs={refs} />} help={profilesHelp()} actions={<ProfileActions />}>
        <DataTable
          caption="Profiles"
          columns={profileListColumns(refs, wide)}
          rows={profiles.rows}
          getRowKey={(p) => p.id}
          pager={profiles.pager}
          status={profiles.status}
          empty={{ title: 'No profiles', text: 'No profiles match these filters.' }}
          onRowClick={(p) => navigate(withReturnTo(`/planning/profiles/${p.id}`, here))}
          rowLabel={(p) => `Open profile ${refs.unitName(p.unitId)} × ${refs.productName(p.productId)}`}
        />
      </TableCard>
    </div>
  );
}
