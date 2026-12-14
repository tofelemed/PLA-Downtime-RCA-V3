import { useCapabilities } from '@/features/auth/use-capabilities';
import { visibleMasterDataSections } from '@/features/master-data/components/master-data-sections';
import { AreaTabs, type AreaTab } from '@/features/ux-kit/page-layout';
import { profilesTabPath, type ProfilesAreaTab } from '../model/profiles-area';
import { CALENDARS_LIST } from '../model/calendar-paths';

/** The five lists of Configuration › Shifts & rates, one tab row (owner 14 Dec 2026). */
export type ShiftsRatesTab = 'calendars' | 'crews' | ProfilesAreaTab;

const CALENDAR_TABS: readonly { key: ShiftsRatesTab; label: string; view?: string }[] = [
  { key: 'calendars', label: 'Calendars' },
  { key: 'crews', label: 'Crews', view: 'crews' },
];

/** A calendar tab's address, the chosen unit kept (`?unitId=`), as the profile tabs keep it. */
function calendarTabPath(view: string | undefined, unitId: string | undefined): string {
  const params = new URLSearchParams();
  if (unitId) params.set('unitId', unitId);
  if (view) params.set('view', view);
  const query = params.toString();
  return query ? `${CALENDARS_LIST}?${query}` : CALENDARS_LIST;
}

const PROFILE_TABS: readonly { key: ProfilesAreaTab; label: string }[] = [
  { key: 'profiles', label: 'Profiles & rates' },
  { key: 'transitions', label: 'Grade transitions' },
  { key: 'streams', label: 'Streams' },
];

/**
 * The tabs of Shifts & rates top right in the header (owner 14 Dec 2026): Calendars · Crews · Profiles & rates · Grade
 * transitions · Streams, each half shown to who may open its page. Every tab carries the chosen unit (`?unitId=`).
 */
export function ShiftsRatesTabs({ current, unitId }: { current: ShiftsRatesTab; unitId?: string }) {
  const capabilities = useCapabilities();
  const open = new Set(visibleMasterDataSections(capabilities).map((section) => section.to));
  const tabs: AreaTab[] = [
    ...(open.has(CALENDARS_LIST) ? CALENDAR_TABS.map((tab) => ({ key: tab.key, label: tab.label, to: calendarTabPath(tab.view, unitId), testId: `tab-${tab.key}` })) : []),
    ...(open.has('/setup/profiles') ? PROFILE_TABS.map((tab) => ({ key: tab.key, label: tab.label, to: profilesTabPath(tab.key, unitId), testId: `tab-${tab.key}` })) : []),
  ];
  return <AreaTabs tabs={tabs} current={current} inHeader label="Pages of Shifts & rates" />;
}
