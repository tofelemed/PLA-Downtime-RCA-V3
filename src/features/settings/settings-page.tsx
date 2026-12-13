import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { Section } from '@/features/ux-kit/page-layout';
import { useCrumbReach } from '@/features/ux-kit/page-layout/crumb-reach';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { type PlantTimezone, usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { cn } from '@/lib/utils';
import { CalendarSettingsForm } from './calendar-settings-form';
import { FactList } from './fact-list';
import { PLANT_SETTINGS_PATH, sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { ConfigurationTabPage } from './configuration-tab-page';
import { displayHelp, plantHelp, weekHelp } from './settings-help';
import { ReportingWeekForms } from './reporting-week-forms';
import { calendarPreferenceOf, useActingTenant } from './use-tenant-display-settings';

const ZONE_SOURCE: Readonly<Record<Exclude<PlantTimezone['source'], 'loading'>, string>> = {
  plant: 'from the plant record',
  'utc-fallback': 'no plant time zone is set; times show in UTC',
};
const PLANTS_PAGE = '/setup/plants';

function PlantFacts({ organization, code, zone }: { organization?: string | null; code?: string | null; zone: ReturnType<typeof usePlantTimezone> }) {
  // while the clock loads no zone is shown as the plant's (1.9 review fix 10)
  const timeZone =
    zone.source === 'loading' ? (
      <span data-testid="plant-timezone">Loading…</span>
    ) : (
      <span data-testid="plant-timezone">
        <span className="font-medium">{zone.timezone}</span> <span className="text-muted-foreground">({ZONE_SOURCE[zone.source]})</span>
      </span>
    );
  return (
    <FactList
      facts={[
        ['Organization', organization || 'Not set'],
        ['Code', code || 'Not set'],
        ['Time zone', timeZone],
      ]}
    />
  );
}

/** "Read only" in the card head when the reader may not change it; the reason is in the card's help (ruling 5). */
const readOnlyBadge = (canEdit: boolean) => (canEdit ? undefined : <StatusBadge tone="neutral">Read only</StatusBadge>);

/** Organizations & plants ↗ for readers who may open it (page 62 ruling 10, X-3: two pages, linked both ways). */
function PlantsLink() {
  const canReach = useCrumbReach();
  if (!canReach(PLANTS_PAGE)) return null;
  return (
    <Link to={PLANTS_PAGE} className={cn(LINK_CLASS, 'text-sm font-medium')}>
      Organizations &amp; plants
      <ExitGlyph />
    </Link>
  );
}

/**
 * Configuration › Plant setup › Plant settings (`/setup/plant-settings`; was the Admin panel's tab, page 62 ruling 3):
 * date and number display, the reporting week and the plant, each card with its one help. The time zone is shown
 * read-only (it is set on the plant's sites and calendars). Loss accounting, PLA cadence and the plant rules with
 * sign-off moved to Loss accounting rules (owner 10 Dec 2026).
 */
export function SettingsPage() {
  const tenant = useActingTenant();
  const zone = usePlantTimezone();
  const { canManagePlantSettings } = useCapabilities();
  const calendar = tenant.data?.calendarSystem;
  const digits = tenant.data?.digits;
  const saved = useMemo(() => calendarPreferenceOf({ calendarSystem: calendar, digits }), [calendar, digits]);
  const state = dataStateOf(tenant);
  // the session placeholder has no week settings: an edit started on it would save over the plant's real weekend
  const weekState = tenant.isPlaceholderData && state === 'ready' ? 'loading' : state;
  const retry = () => void tenant.refetch();
  return (
    <ConfigurationTabPage title={sectionNameOf(PLANT_SETTINGS_PATH)}>
      <Section framed id="display" title="Date and number display" titleAside={readOnlyBadge(canManagePlantSettings)} help={displayHelp()} attributes={{ 'data-testid': 'plant-display-settings' }}>
        <DataState state={state} error={tenant.error} onRetry={retry}>
          <CalendarSettingsForm saved={saved} timeZone={zone.timezone} canEdit={canManagePlantSettings} />
        </DataState>
      </Section>
      <Section framed id="reporting-week" title="Reporting week" titleAside={readOnlyBadge(canManagePlantSettings)} help={weekHelp()} attributes={{ 'data-testid': 'plant-week-start' }}>
        <DataState state={weekState} error={tenant.error} onRetry={retry}>
          <ReportingWeekForms plant={tenant.data} canEdit={canManagePlantSettings} />
        </DataState>
      </Section>
      <Section framed id="plant" title="Plant" actions={<PlantsLink />} help={plantHelp()}>
        <PlantFacts organization={tenant.data?.organizationName} code={tenant.data?.code} zone={zone} />
      </Section>
    </ConfigurationTabPage>
  );
}
