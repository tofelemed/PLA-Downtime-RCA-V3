import type { ReactNode } from 'react';
import type { ProfileView } from '@/api/v2/types/profiles';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { CAPACITY_MODEL_LABELS, labelOf, RATE_TIMEBASE_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { useCalendarPreference } from '@/lib/dates';
import { formatShortDateTime } from '@/lib/dates/short-date';
import { usePeopleLine } from '../hooks/use-people-line';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { RateTable } from './rate-table';
import { ValuationRateTable } from './valuation-rate-table';
import { VersionActions } from './version-actions';

export interface ProfileDetailProps {
  profile: ProfileView;
  refs: PlanningRefs;
  onEdit: () => void;
}

/** Capacity / cycle time from the old master data kept on a seeded draft: review values, never a rate. */
function LegacyValues({ profile }: { profile: ProfileView }) {
  const legacy = profile.legacy;
  if (!legacy || (legacy.capacity === null && legacy.idealCycleTime === null)) return null;
  return (
    <p className="text-xs text-muted-foreground" data-testid="legacy-values">
      Earlier master-data values, for review only: capacity {legacy.capacity === null ? 'not recorded' : `${legacy.capacity} ${legacy.capacityUom ?? ''}`.trim()} · ideal cycle
      time {legacy.idealCycleTime === null ? 'not recorded' : `${legacy.idealCycleTime} s`}. Enter and approve a sustained rate instead.
    </p>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{term}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/** The version's facts (page 53 ruling 12): quantity unit, timebase, capacity model and validity with the year. */
function Facts({ profile, tz }: { profile: ProfileView; tz: string }) {
  const pref = useCalendarPreference();
  const at = (iso: string) => formatShortDateTime(iso, { ...pref, timeZone: tz }, true);
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-4" data-testid="profile-facts">
      <Fact term="Quantity unit">{profile.quantityUom ?? 'Not set'}</Fact>
      <Fact term="Rate timebase">{profile.rateTimebase ? labelOf(RATE_TIMEBASE_LABELS, profile.rateTimebase) : 'Not set'}</Fact>
      <Fact term="Capacity model">{labelOf(CAPACITY_MODEL_LABELS, profile.capacityModel)}</Fact>
      <Fact term="Effective">{`${at(profile.effectiveFrom)} – ${profile.effectiveTo ? at(profile.effectiveTo) : 'open-ended'}`}</Fact>
    </dl>
  );
}

/** "Drafted by Bahram · Approved by Reza · 18 Oct 2026 15:59" and the self-decision badge (X-4, Ask 53.1). */
function PeopleLine({ profile, tz }: { profile: ProfileView; tz: string }) {
  const line = usePeopleLine(profile, tz);
  if (!line) return null;
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground" data-testid="profile-people">
      {line}
      <SelfDecisionBadge selfDecided={profile.selfDecided} />
    </p>
  );
}

/** One profile version: key, quantity unit and timebase, validity, approval, rates and valuation rates. */
export function ProfileDetail({ profile, refs, onEdit }: ProfileDetailProps) {
  const tz = refs.timezone;
  return (
    <div className="space-y-6" data-testid="profile-detail" data-profile-id={profile.id}>
      <Section
        framed
        id="profile-version"
        title={`Version ${profile.version}`}
        titleAside={
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <VersionStateBadge state={profile.state} />
            {profile.inForce === true && <InForceBadge />}
          </span>
        }
      >
        <div className="space-y-3">
          <PeopleLine profile={profile} tz={tz} />
          <Facts profile={profile} tz={tz} />
          <LegacyValues profile={profile} />
          <VersionActions resource="profiles" id={profile.id} state={profile.state} timezone={tz} onEdit={onEdit} testId="profile-actions" authorId={profile.createdBy} confirmApprove version={profile.version} />
        </div>
      </Section>
      <RateTable profile={profile} timezone={tz} />
      <ValuationRateTable profile={profile} timezone={tz} />
    </div>
  );
}
