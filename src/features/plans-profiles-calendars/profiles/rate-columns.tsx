import type { ReactNode } from 'react';
import type { ProfileView, RateView } from '@/api/v2/types/profiles';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, RATE_KIND_LABELS } from '@/features/ux-kit/labels';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { Quantity } from '@/features/ux-kit/quantity';
import { VersionCell, VersionNumberCell, VersionStateCell } from '../components/version-cell';
import { ProfileNotApprovedBadge } from './profile-not-approved-badge';
import { retireInForceNote } from './version-actions-model';
import { VersionActions } from './version-actions';

type Column = DataTableColumn<RateView>;

export interface RateColumnsInput {
  profile: ProfileView;
  timezone: string;
  /** profile approvers only: otherwise the Actions column would stay empty (QA planning, page 53 ruling 9) */
  withActions: boolean;
  /** 640 px and wider: the table; narrower: one stacked column (ruling 25) */
  wide: boolean;
}

const markerAttributes = (r: RateView) => ({ 'data-kind': r.rateKind, 'data-version': String(r.version), 'data-state': r.state });

const rowMarker = (r: RateView, children: ReactNode) => (
  <div data-testid="rate-row" {...markerAttributes(r)}>
    {children}
  </div>
);

/** The stacked phone row's version cell, then "Profile not approved yet" when the rate is approved on a draft profile version (S3). */
const versionOf = (r: RateView, profile: ProfileView, timezone: string) => (
  <span className="inline-flex flex-wrap items-center gap-1.5">
    <VersionCell version={r} timezone={timezone} />
    <ProfileNotApprovedBadge rate={r} profile={profile} />
  </span>
);

/** The State column: the state (or "In force"), "Imported", and "Profile not approved yet" (S3), as one badge row. */
const stateOf = (r: RateView, profile: ProfileView) => (
  <span className="inline-flex flex-wrap items-center gap-1.5">
    <VersionStateCell version={r} />
    <ProfileNotApprovedBadge rate={r} profile={profile} />
  </span>
);

const rateOf = (r: RateView, uom: string | null) => <Quantity value={r.rate} uom={uom ? `${uom}/${r.timebase}` : null} />;
const perSecondOf = (r: RateView, uom: string | null) => <Quantity value={r.ratePerSecond} uom={uom ? `${uom}/s` : null} fractionDigits={8} />;
const effectiveOf = (r: RateView, timezone: string) => <PlantTimeRange short className="whitespace-nowrap" from={r.effectiveFrom} to={r.effectiveTo} tz={timezone} />;
const actionsOf = (r: RateView, timezone: string) => (
  <VersionActions
    resource="rates"
    id={r.id}
    state={r.state}
    timezone={timezone}
    testId="rate-actions"
    authorId={r.createdBy}
    confirmApprove
    version={r.version}
    retireNote={r.inForce === true ? retireInForceNote('rates', labelOf(RATE_KIND_LABELS, r.rateKind)) : undefined}
  />
);

/** Owner 14 Dec 2026, one value per cell: Kind · Version · State · Rate · Per second · Effective; without approve rights the row marker moves to the Version cell. */
function wideColumns({ profile, timezone, withActions }: RateColumnsInput): Column[] {
  const uom = profile.quantityUom;
  const columns: Column[] = [
    { id: 'kind', header: 'Kind', cell: (r) => labelOf(RATE_KIND_LABELS, r.rateKind) },
    { id: 'version', header: 'Version', cell: (r) => <VersionNumberCell version={r} timezone={timezone} marker={withActions ? undefined : (cell) => rowMarker(r, cell)} /> },
    { id: 'state', header: 'State', cell: (r) => stateOf(r, profile) },
    { id: 'rate', header: 'Rate', align: 'right', nowrap: true, cell: (r) => rateOf(r, uom) },
    { id: 'perSecond', header: 'Per second', align: 'right', nowrap: true, cell: (r) => perSecondOf(r, uom) },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (r) => effectiveOf(r, timezone) },
  ];
  if (!withActions) return columns;
  return [...columns, { id: 'actions', header: 'Actions', cell: (r) => rowMarker(r, actionsOf(r, timezone)) }];
}

/** Ruling 25: kind and version; rate · per second; effective; actions. */
function stackedColumn({ profile, timezone, withActions }: RateColumnsInput): Column {
  const uom = profile.quantityUom;
  return {
    id: 'kind',
    header: 'Rate version',
    cell: (r) => (
      <StackedCell
        testId="rate-row"
        attributes={markerAttributes(r)}
        lines={[
          { parts: [labelOf(RATE_KIND_LABELS, r.rateKind)], tone: 'strong' },
          { parts: [<span key="version">{versionOf(r, profile, timezone)}</span>] },
          { parts: [rateOf(r, uom), perSecondOf(r, uom)], keepWhole: true },
          { parts: [effectiveOf(r, timezone)], keepWhole: true },
        ]}
        action={withActions ? actionsOf(r, timezone) : undefined}
      />
    ),
  };
}

/** The rate table's columns (page 53 rulings 5, 13, 25). */
export function rateColumns(input: RateColumnsInput): Column[] {
  return input.wide ? wideColumns(input) : [stackedColumn(input)];
}
