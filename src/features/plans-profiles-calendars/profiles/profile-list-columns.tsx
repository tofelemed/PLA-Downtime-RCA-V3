import type { ProfileView } from '@/api/v2/types/profiles';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { CAPACITY_MODEL_LABELS, labelOf } from '@/features/ux-kit/labels';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { VersionCell } from '../components/version-cell';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { operatingModeLabel } from '../model/plan-labels';

type Column = DataTableColumn<ProfileView>;

/** "HDPE Extruder 1 × HDPE grade A", the row marker the specs read. */
const profileNameOf = (profile: ProfileView, refs: PlanningRefs) => (
  <span className="font-medium" data-testid="profile-row" data-profile-id={profile.id}>
    {refs.unitName(profile.unitId)} × {refs.productName(profile.productId)}
  </span>
);

/** "17 Oct 06:00 – open-ended" on the plant clock, the year only outside the current plant year, full instants in `title` (P7). */
const effectiveOf = (profile: ProfileView, refs: PlanningRefs) => (
  <PlantTimeRange short className="whitespace-nowrap" from={profile.effectiveFrom} to={profile.effectiveTo} tz={refs.timezone} />
);

/** Ruling 5: Profile · Operating mode · Version · Capacity model · Effective. */
function wideColumns(refs: PlanningRefs): Column[] {
  return [
    { id: 'key', header: 'Profile', cell: (p) => profileNameOf(p, refs) },
    { id: 'mode', header: 'Operating mode', cell: (p) => operatingModeLabel(p.operatingMode) },
    { id: 'version', header: 'Version', cell: (p) => <VersionCell version={p} timezone={refs.timezone} /> },
    { id: 'capacity', header: 'Capacity model', cell: (p) => labelOf(CAPACITY_MODEL_LABELS, p.capacityModel) },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (p) => effectiveOf(p, refs) },
  ];
}

/** Ruling 25: below 640 px each profile stacks: profile; mode · capacity model; version and its badges; effective. */
function stackedColumn(refs: PlanningRefs): Column {
  return {
    id: 'key',
    header: 'Profile',
    cell: (p) => (
      <StackedCell
        testId="profile-stacked"
        lines={[
          { parts: [profileNameOf(p, refs)], tone: 'strong' },
          { parts: [operatingModeLabel(p.operatingMode), labelOf(CAPACITY_MODEL_LABELS, p.capacityModel)], tone: 'muted' },
          { parts: [<VersionCell key="version" version={p} timezone={refs.timezone} />] },
          { parts: [effectiveOf(p, refs)], keepWhole: true },
        ]}
      />
    ),
  };
}

/** The profile list's columns: the wide table from 640 px, one stacked column below (no sideways scroll at 390). */
export function profileListColumns(refs: PlanningRefs, wide: boolean): Column[] {
  return wide ? wideColumns(refs) : [stackedColumn(refs)];
}
