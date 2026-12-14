import type { ProfileView } from '@/api/v2/types/profiles';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { CAPACITY_MODEL_LABELS, labelOf } from '@/features/ux-kit/labels';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { VersionCell, VersionNumberCell, VersionStateCell } from '../components/version-cell';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { operatingModeLabel } from '../model/plan-labels';

type Column = DataTableColumn<ProfileView>;

/** The unit, the row marker the specs read. */
const unitOf = (profile: ProfileView, refs: PlanningRefs) => (
  <span data-testid="profile-row" data-profile-id={profile.id}>
    {refs.unitName(profile.unitId)}
  </span>
);

/** "17 Oct 06:00 – open-ended" on the plant clock, the year only outside the current plant year, full instants in `title` (P7). */
const effectiveOf = (profile: ProfileView, refs: PlanningRefs) => (
  <PlantTimeRange short className="whitespace-nowrap" from={profile.effectiveFrom} to={profile.effectiveTo} tz={refs.timezone} />
);

/** Owner 14 Dec 2026, one value per cell: Unit · Product · Operating mode · Version · State · Capacity model · Effective. */
function wideColumns(refs: PlanningRefs): Column[] {
  return [
    { id: 'unit', header: 'Unit', cell: (p) => unitOf(p, refs) },
    { id: 'product', header: 'Product', cell: (p) => refs.productName(p.productId) },
    { id: 'mode', header: 'Operating mode', cell: (p) => operatingModeLabel(p.operatingMode) },
    { id: 'version', header: 'Version', cell: (p) => <VersionNumberCell version={p} timezone={refs.timezone} /> },
    { id: 'state', header: 'State', cell: (p) => <VersionStateCell version={p} /> },
    { id: 'capacity', header: 'Capacity model', cell: (p) => labelOf(CAPACITY_MODEL_LABELS, p.capacityModel) },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (p) => effectiveOf(p, refs) },
  ];
}

/** Ruling 25: below 640 px each profile stacks: unit · product; mode · capacity model; version and its badges; effective. */
function stackedColumn(refs: PlanningRefs): Column {
  return {
    id: 'unit',
    header: 'Profile',
    cell: (p) => (
      <StackedCell
        testId="profile-stacked"
        lines={[
          { parts: [unitOf(p, refs), refs.productName(p.productId)], tone: 'strong' },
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
