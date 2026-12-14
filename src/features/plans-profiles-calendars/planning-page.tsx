import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ShiftsRatesLayout } from './components/shifts-rates-layout';
import type { ShiftsRatesTab } from './components/shifts-rates-tabs';
import { PlansHeaderFilters } from './plans/plans-header-filters';
import { useUnitParam } from './hooks/use-unit-param';
import { pageNameOf } from '@/features/auth/navigation-items';
import { sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const PlansTab = lazy(() => import('./plans/plans-tab').then((m) => ({ default: m.PlansTab })));
const ProfilesTab = lazy(() => import('./profiles/profiles-tab').then((m) => ({ default: m.ProfilesTab })));
const TransitionStandardsTab = lazy(() => import('./profiles/transition-standards-tab').then((m) => ({ default: m.TransitionStandardsTab })));
const UnitStreamsTab = lazy(() => import('./streams/unit-streams-tab').then((m) => ({ default: m.UnitStreamsTab })));
const CalendarsView = lazy(() => import('./calendars/calendars-view').then((m) => ({ default: m.CalendarsView })));

const TABS = [
  { value: 'plans', label: 'Plans', Component: PlansTab },
  { value: 'profiles', label: 'Profiles & rates', Component: ProfilesTab },
  { value: 'transitions', label: 'Grade transitions', Component: TransitionStandardsTab },
  { value: 'streams', label: 'Streams', Component: UnitStreamsTab },
  { value: 'calendars', label: 'Calendars & crews', Component: CalendarsView },
] as const;

type TabValue = (typeof TABS)[number]['value'];

/**
 * The three pages of these tabs (owner 21 Oct 2026): plans stay under Production, profiles and calendars are
 * set up once and live under Setup.
 */
const VIEWS = {
  plans: { path: '/planning', tabs: ['plans'], title: pageNameOf('/planning') },
  profiles: { path: '/setup/profiles', tabs: ['profiles', 'transitions', 'streams'], title: sectionNameOf('/setup/profiles') },
  calendars: { path: '/setup/calendars', tabs: ['calendars'], title: sectionNameOf('/setup/calendars') },
} satisfies Record<string, { path: string; tabs: readonly TabValue[]; title: string }>;

export type PlanningView = keyof typeof VIEWS;

/** The page a tab lives on (old `/planning?tab=calendars` links are sent there). */
function viewOfTab(tab: string | null): PlanningView | null {
  const found = (Object.keys(VIEWS) as PlanningView[]).find((view) => (VIEWS[view].tabs as readonly string[]).includes(tab ?? ''));
  return found ?? null;
}

/** The Calendars & crews view's tab: Calendars, or Crews with `?view=crews` (owner 14 Dec 2026: one tab row). */
function shiftsTabOf(view: PlanningView, tab: string, params: URLSearchParams): ShiftsRatesTab {
  if (view === 'calendars') return params.get('view') === 'crews' ? 'crews' : 'calendars';
  return tab as ShiftsRatesTab;
}

/**
 * Production plans, or the profiles / calendars set up for them: capability and schedule as versioned master
 * data, previews from the server before every approval. Plans keep their own header; the calendars and profiles lists
 * are the tabs of Configuration › Shifts & rates (owner 14 Dec 2026). The tab is in the URL (`?tab=`, `?view=crews`);
 * records, forms and editors are sub-pages (`/planning/plans/…`, `/planning/profiles/…`, `/planning/calendars/…`).
 */
export function PlanningPage({ view = 'plans' }: { view?: PlanningView }) {
  const tenantId = useV2TenantId();
  const [params] = useLatestSearchParams();
  const [unitId] = useUnitParam();
  const page = VIEWS[view];
  const tabs = TABS.filter((t) => (page.tabs as readonly string[]).includes(t.value));
  const wanted = params.get('tab');
  const home = viewOfTab(wanted);
  if (home && home !== view) {
    const rest = new URLSearchParams(params);
    if (VIEWS[home].tabs.length === 1) rest.delete('tab');
    const query = rest.toString();
    return <Navigate to={`${VIEWS[home].path}${query ? `?${query}` : ''}`} replace />;
  }
  const active = tabs.find((t) => t.value === wanted) ?? tabs[0];
  const tab = active.value;
  if (!tenantId) return <DataState state="no-permission" detail={`Choose a plant to manage its ${page.title.toLowerCase()}.`} />;
  const panel = (
    <div data-testid={`panel-${active.value}`}>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <active.Component />
      </Suspense>
    </div>
  );
  if (view !== 'plans') {
    return (
      <ShiftsRatesLayout current={shiftsTabOf(view, tab, params)} unitId={unitId}>
        {panel}
      </ShiftsRatesLayout>
    );
  }
  return (
    <Page width="wide">
      <div data-testid="planning-page" className="space-y-6">
        <PageHeader eyebrow="Daily operations" title={page.title} actions={<PlansHeaderFilters />} />
        {panel}
      </div>
    </Page>
  );
}

/** Route element of `/setup/profiles` (Setup → Profiles & rates). */
export const SetupProfilesPage = () => <PlanningPage view="profiles" />;
/** Route element of `/setup/calendars` (Setup → Calendars & crews). */
export const SetupCalendarsPage = () => <PlanningPage view="calendars" />;
