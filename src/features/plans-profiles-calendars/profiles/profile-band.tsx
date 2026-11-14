import { useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useProfiles } from '@/api/v2/queries/profiles';
import { useLoadAllPages } from '@/api/v2/queries/use-load-all-pages';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ProfileView } from '@/api/v2/types/profiles';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { returnTargetOf, withReturnTo } from '@/features/ux-kit/page-layout';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { operatingModeLabel } from '../model/plan-labels';
import { PROFILES_PAGE } from '../model/profiles-area';

const EXIT = 'text-sm font-medium text-primary hover:underline';

/** "HDPE Extruder 1 × HDPE grade A · Normal · Version 1": one profile version as the selector names it. */
function profileOptionLabel(profile: ProfileView, refs: PlanningRefs): string {
  return `${refs.unitName(profile.unitId)} × ${refs.productName(profile.productId)} · ${operatingModeLabel(profile.operatingMode)} · Version\u00a0${profile.version}`;
}

/** Every profile version of the plant for the selector: the first page at once, the rest when the field is used. */
function useProfileOptions(refs: PlanningRefs) {
  const query = useProfiles({});
  const loadAll = useLoadAllPages(query);
  const { data } = query;
  const options = useMemo(() => flattenPages(data?.pages).map((p) => ({ value: p.id, label: profileOptionLabel(p, refs) })), [data, refs]);
  return { options, loadAll };
}

export interface ProfileBandProps {
  profileId: string | null;
  /** the shown profile once loaded (the field names it while the options load) */
  profile: ProfileView | undefined;
  refs: PlanningRefs;
  /** "All profiles ↗": the list as it was left */
  listTo: string;
}

/**
 * The profile page's band (page 53 rulings 11, P14): the profile selector first (`ObjectSearchSelect` single, every
 * profile version, the remaining pages read when the field is used; choosing opens that profile with `?back=` kept),
 * "All profiles ↗" at its end; below 640 px one summary button.
 */
export function ProfileBand({ profileId, profile, refs, listTo }: ProfileBandProps) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { options, loadAll } = useProfileOptions(refs);
  const back = returnTargetOf(search, [PROFILES_PAGE]);
  const name = profile ? profileOptionLabel(profile, refs) : 'Profile';
  const choose = (next: string[]) => {
    const id = next[0];
    if (id && id !== profileId) navigate(back ? withReturnTo(`/planning/profiles/${id}`, back) : `/planning/profiles/${id}`);
  };
  const end = (
    <Link to={listTo} className={EXIT} data-testid="profile-list-exit">
      All profiles
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Profile" summary={name} end={end} testId="profile-band">
      <div className="min-w-0 max-w-full" onFocus={() => void loadAll()} onPointerDown={() => void loadAll()}>
        <ObjectSearchSelect
          mode="single"
          label="Profile"
          allLabel={name}
          selectedLabel={profile ? name : undefined}
          widthClass="sm:w-[28rem]"
          options={options}
          selected={profileId ? [profileId] : []}
          onChange={choose}
          testId="profile-select"
        />
      </div>
    </PageBand>
  );
}
