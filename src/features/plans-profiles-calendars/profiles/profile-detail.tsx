import type { ReactNode } from 'react';
import type { ProfileView } from '@/api/v2/types/profiles';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { CAPACITY_MODEL_LABELS, labelOf, RATE_TIMEBASE_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { useCalendarPreference } from '@/lib/dates';
import { formatShortDateTime } from '@/lib/dates/short-date';
import { StatusIcon } from '@/lib/icons';
import { usePeopleLine } from '../hooks/use-people-line';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { profileVersionHelp } from '../model/profile-page-help';
import { ProfileHeadActions, ProfileRetireFoot } from './profile-version-actions';
import { RateTable } from './rate-table';
import { ValuationRateTable } from './valuation-rate-table';

export interface ProfileDetailProps {
  profile: ProfileView;
  refs: PlanningRefs;
  onEdit: () => void;
}

const INFO_NOTE = 'flex items-start gap-2 rounded-md border-l-[3px] border-status-info-fg bg-status-info-bg px-3 py-2 text-sm text-status-info-fg';

/** Capacity / cycle time from the old master data kept on a seeded draft: review values, never a rate (an info note, ruling 12). */
function LegacyValues({ profile }: { profile: ProfileView }) {
  const legacy = profile.legacy;
  if (!legacy || (legacy.capacity === null && legacy.idealCycleTime === null)) return null;
  const capacity = legacy.capacity === null ? 'not recorded' : `${legacy.capacity} ${legacy.capacityUom ?? ''}`.trim();
  const cycle = legacy.idealCycleTime === null ? 'not recorded' : `${legacy.idealCycleTime} s`;
  return (
    <p role="note" className={INFO_NOTE} data-testid="legacy-values">
      <StatusIcon.info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        Earlier master-data values, for review only: capacity {capacity} · ideal cycle time {cycle}. Enter and approve a sustained rate instead.
      </span>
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

/** The version's state, and "In force" from the server's mark, beside the card title. */
function VersionBadges({ profile }: { profile: ProfileView }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <VersionStateBadge state={profile.state} />
      {profile.inForce === true && <InForceBadge />}
    </span>
  );
}

/**
 * One profile version (page 53 rulings 12–14): the framed card "Version n" — badges beside the title, "Edit draft" and
 * "Approve…" in its head with the help, who drafted and approved it, the facts, the earlier values, "Retire…" apart at
 * its foot — then the rate and valuation rate cards.
 */
export function ProfileDetail({ profile, refs, onEdit }: ProfileDetailProps) {
  const tz = refs.timezone;
  return (
    <div className="space-y-6" data-testid="profile-detail" data-profile-id={profile.id}>
      <Section
        framed
        id="profile-version"
        title={`Version ${profile.version}`}
        titleAside={<VersionBadges profile={profile} />}
        actions={<ProfileHeadActions profile={profile} timezone={tz} onEdit={onEdit} />}
        help={profileVersionHelp()}
      >
        <div className="space-y-3">
          <PeopleLine profile={profile} tz={tz} />
          <Facts profile={profile} tz={tz} />
          <LegacyValues profile={profile} />
          <ProfileRetireFoot profile={profile} timezone={tz} />
        </div>
      </Section>
      <RateTable profile={profile} timezone={tz} />
      <ValuationRateTable profile={profile} timezone={tz} />
    </div>
  );
}
