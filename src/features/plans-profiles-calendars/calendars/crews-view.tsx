import { useState, type ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useCrewRotations, useCrews } from '@/api/v2/queries/calendars';
import type { CrewRotationView } from '@/api/v2/types/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { EmptyMessage } from '@/features/ux-kit/data-table/data-table-states';
import { DataState } from '@/features/ux-kit/data-state';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useShowsSites, useSitesStatus, useSiteWords, type SitesStatus } from '@/features/ux-kit/use-shows-sites';
import { useCalendarPreference } from '@/lib/dates';
import { plantToday } from '@/lib/dates/zoned-time';
import { ActionIcon } from '@/lib/icons';
import type { Option } from '../components/native-select';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useSearchParam } from '../hooks/use-unit-param';
import { effectiveListText, listDay } from '../model/calendar-dates';
import { crewsHelp } from '../model/calendar-help';
import { cycleWords } from '../model/crew-cycle';
import { CrewDialog } from './crew-dialog';
import { RotationDialog } from './rotation-dialog';
import { RotationRowActions } from './rotation-row-actions';

type Adding = 'crew' | 'rotation';

const NO_CREW = 'Add a crew first.';
const CREWS_UNKNOWN = 'The crews are not loaded yet.';
const CHOOSE = 'Choose a crew';

/** The rotation table (ruling 11): Effective · Cycle day 1 · Shift cycle, one stacked column on a phone. */
function RotationTable({ crewId, timezone, canWrite }: { crewId: string; timezone: string; canWrite: boolean }) {
  const pref = useCalendarPreference();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const rotations = useCrewRotations(crewId);
  const today = plantToday(timezone);
  const effective = (r: CrewRotationView) => effectiveListText({ from: r.effectiveFrom, to: r.effectiveTo }, pref, today);
  const day1 = (r: CrewRotationView) => listDay(r.pattern.anchorDate, pref, today);
  const columns: DataTableColumn<CrewRotationView>[] = wide
    ? [
        { id: 'effective', header: 'Effective', nowrap: true, cell: (r) => <span data-testid="rotation-row">{effective(r)}</span> },
        { id: 'anchor', header: 'Cycle day 1', nowrap: true, cell: day1 },
        { id: 'cycle', header: 'Shift cycle', cell: (r) => cycleWords(r.pattern.cycle) },
      ]
    : [{ id: 'rotation', header: 'Rotation', cell: (r) => <StackedCell testId="rotation-row" lines={[{ parts: [effective(r)], tone: 'strong' }, { parts: [`Cycle day 1: ${day1(r)}`, cycleWords(r.pattern.cycle)] }]} /> }];
  // 7.2b: calendar writers change or delete a rotation; what is offered follows the server's `started`
  if (canWrite) columns.push({ id: 'actions', header: '', headerLabel: 'Actions', align: 'right', cell: (r) => <RotationRowActions rotation={r} timezone={timezone} /> });
  return (
    <div data-testid="rotation-list">
      <DataTable caption="Crew rotations" columns={columns} rows={flattenPages(rotations.data?.pages)} getRowKey={(r) => r.id} status={{ isLoading: rotations.isLoading, isError: rotations.isError, error: rotations.error }} empty={{ title: 'No rotations', text: 'No rotation for this crew yet.' }} />
    </div>
  );
}

/** What the card shows instead of a rotation table: no crew yet, or none chosen. */
function NoRotations({ hasCrews }: { hasCrews: boolean }) {
  const words = useSiteWords();
  const empty = hasCrews ? { title: 'No crew chosen', text: 'Choose a crew to see its rotations.' } : { title: 'No crews', text: words('This site has no crews yet.') };
  return (
    <div className="py-6" data-testid="crew-empty">
      <EmptyMessage empty={empty} />
    </div>
  );
}

/** Crews are read by site: loading, or the error with Retry, until the plant's sites are known; never "no crews" meanwhile. */
function BySite({ sites, children }: { sites: SitesStatus; children: ReactNode }) {
  if (sites.isLoading) return <DataState state="loading" />;
  if (sites.isError) return <DataState state="error" error={sites.error} onRetry={sites.onRetry} />;
  return <>{children}</>;
}

/** "Add crew" (outline) and "Add rotation" (primary), its reason after it until a crew exists (ruling 10). */
function AddActions({ hasCrews, crewsKnown, onAdd }: { hasCrews: boolean; crewsKnown: boolean; onAdd: (what: Adding) => void }) {
  const missing = crewsKnown ? NO_CREW : CREWS_UNKNOWN;
  return (
    <>
      <Button type="button" size="sm" variant="outline" className="whitespace-nowrap" onClick={() => onAdd('crew')} data-testid="crew-add">
        <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
        Add crew
      </Button>
      <Button type="button" size="sm" className="whitespace-nowrap" onClick={() => onAdd('rotation')} disabled={!hasCrews} aria-describedby={hasCrews ? undefined : 'rotation-add-reason'} data-testid="rotation-add">
        <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
        Add rotation
      </Button>
      <DisabledReason id="rotation-add-reason" reason={hasCrews ? null : missing} />
    </>
  );
}

/**
 * The Crews view (page 52 rulings 9–11): the band chooses a crew (`?crewId=`, kept on reload); the "Rotations" card
 * holds "Add crew" and "Add rotation" for calendar writers and its help in the head, then the crew's rotations. Crews
 * belong to the whole site and only label shifts. Dialogs end in a toast; a refusal is the red alert, input kept.
 */
export function CrewsView() {
  const { canWriteCalendars } = useCapabilities();
  const refs = usePlanningRefs();
  const showsSites = useShowsSites();
  const siteId = refs.defaultSiteId ?? undefined;
  const sites = useSitesStatus();
  const sitesKnown = !sites.isLoading && !sites.isError;
  const crews = flattenPages(useCrews(siteId, sitesKnown).data?.pages);
  const crewOptions: Option[] = crews.map((c) => ({ value: c.id, label: c.name }));
  const [crewId, setCrewId] = useSearchParam('crewId');
  const [adding, setAdding] = useState<Adding | null>(null);
  const closeDialog = (chosen?: string) => {
    if (chosen) setCrewId(chosen);
    setAdding(null);
  };
  const nameOf = (id: string) => crewOptions.find((o) => o.value === id)?.label ?? (id ? 'Unknown crew' : CHOOSE);
  const ids = [...new Set(['', ...crewOptions.map((o) => o.value), crewId])];
  return (
    <div className="space-y-6" data-testid="crew-rotations">
      {/* one control: the band never folds on a phone (UI review 52.4) */}
      <PageBand label="Crews">
        <BandSelect id="crewSelect" label="Crew" value={crewId} options={ids} labelOf={nameOf} onChange={setCrewId} widthClass="sm:w-56" />
      </PageBand>
      <Section framed title="Rotations" titleHidden actions={canWriteCalendars ? <AddActions hasCrews={crews.length > 0} crewsKnown={sitesKnown} onAdd={setAdding} /> : undefined} help={crewsHelp({ showsSites })}>
        <BySite sites={sites}>
          {crewId ? <RotationTable crewId={crewId} timezone={refs.timezone} canWrite={canWriteCalendars} /> : <NoRotations hasCrews={crews.length > 0} />}
        </BySite>
      </Section>
      {adding === 'crew' && <CrewDialog siteId={siteId} timezone={refs.timezone} onClose={closeDialog} />}
      {adding === 'rotation' && <RotationDialog crewOptions={crewOptions} crewId={crewId} timezone={refs.timezone} onClose={closeDialog} />}
    </div>
  );
}
