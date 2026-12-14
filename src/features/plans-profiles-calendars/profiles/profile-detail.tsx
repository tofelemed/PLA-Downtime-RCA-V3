import type { ProfileView } from '@/api/v2/types/profiles';
import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { CAPACITY_MODEL_LABELS, labelOf, RATE_TIMEBASE_LABELS } from '@/features/ux-kit/labels';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { useCalendarPreference } from '@/lib/dates';
import { formatShortDateTime } from '@/lib/dates/short-date';
import { TableCard } from '../components/table-card';
import { usePeopleLine } from '../hooks/use-people-line';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { operatingModeLabel } from '../model/plan-labels';
import { profileVersionHelp } from '../model/profile-page-help';
import { RateTable } from './rate-table';
import { ValuationRateTable } from './valuation-rate-table';

export interface ProfileDetailProps {
  profile: ProfileView;
  refs: PlanningRefs;
}

/** Capacity / cycle time from the old master data kept on a seeded draft: review values, never a rate (the card's "!"). */
function legacyNotice(profile: ProfileView): string | undefined {
  const legacy = profile.legacy;
  if (!legacy || (legacy.capacity === null && legacy.idealCycleTime === null)) return undefined;
  const capacity = legacy.capacity === null ? 'not recorded' : `${legacy.capacity} ${legacy.capacityUom ?? ''}`.trim();
  const cycle = legacy.idealCycleTime === null ? 'not recorded' : `${legacy.idealCycleTime} s`;
  return `Earlier master-data values, for review only: capacity ${capacity} · ideal cycle time ${cycle}. Enter and approve a sustained rate instead.`;
}

/** The version's facts as label + value rows (owner 14 Dec 2026): the key, the rate basis, validity, who and when. */
function useProfileFacts(profile: ProfileView, refs: PlanningRefs): RecordFact[] {
  const pref = useCalendarPreference();
  const people = usePeopleLine(profile, refs.timezone);
  const at = (iso: string) => formatShortDateTime(iso, { ...pref, timeZone: refs.timezone }, true);
  return [
    { label: 'Unit', value: refs.unitName(profile.unitId) },
    { label: 'Product', value: refs.productName(profile.productId) },
    { label: 'Operating mode', value: operatingModeLabel(profile.operatingMode) },
    { label: 'Quantity unit', value: profile.quantityUom ?? '' },
    { label: 'Rate timebase', value: profile.rateTimebase ? labelOf(RATE_TIMEBASE_LABELS, profile.rateTimebase) : '' },
    { label: 'Capacity model', value: labelOf(CAPACITY_MODEL_LABELS, profile.capacityModel) },
    { label: 'Effective', value: <span data-testid="profile-effective">{`${at(profile.effectiveFrom)} – ${profile.effectiveTo ? at(profile.effectiveTo) : 'open-ended'}`}</span> },
    {
      label: 'Decided',
      value: people ? (
        <span className="inline-flex flex-wrap items-center gap-2" data-testid="profile-people">
          {people}
          <SelfDecisionBadge selfDecided={profile.selfDecided} />
        </span>
      ) : (
        ''
      ),
    },
  ];
}

/**
 * One profile version (owner 14 Dec 2026): the full-width card "Version n" — its facts as label + value rows, the earlier
 * master-data values as its one "!" — then the Rates and Valuation rates cards, one under the other. The version's
 * actions sit top right in the page header.
 */
export function ProfileDetail({ profile, refs }: ProfileDetailProps) {
  const tz = refs.timezone;
  const facts = useProfileFacts(profile, refs);
  return (
    <div className="space-y-4" data-testid="profile-detail" data-profile-id={profile.id}>
      <TableCard id="profile-version" title={`Version ${profile.version}`} help={profileVersionHelp()} warn={legacyNotice(profile)} testId="profile-version-card">
        <RecordFacts facts={facts} testId="profile-facts" />
      </TableCard>
      <RateTable profile={profile} timezone={tz} />
      <ValuationRateTable profile={profile} timezone={tz} />
    </div>
  );
}
