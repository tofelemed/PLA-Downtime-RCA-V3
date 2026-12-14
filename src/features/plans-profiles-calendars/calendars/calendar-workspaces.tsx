import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CalendarPublishView, CalendarVersionView } from '@/api/v2/types/calendars';
import { useEditMode } from '@/features/codes-admin/hooks/use-edit-mode';
import { Button } from '@/features/ux-kit/controls/button';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { ShiftsRatesSubLayout } from '../components/shifts-rates-layout';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import { useCalendarEditor, type CalendarScope } from '../hooks/use-calendar-editor';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { usePlantWeekStart } from '../hooks/use-plant-week-start';
import { draftOf } from '../model/calendar-draft';
import { shownVersionState } from '../model/calendar-words';
import { CalendarPreviewPanel } from './calendar-preview-panel';
import { CalendarStepForm } from './calendar-step-form';
import { CalendarVersionChoice, PublishedVersionActions } from './calendar-version-actions';
import { CalendarVersionView as ReadOnlyVersion } from './calendar-version-view';
import { PublishAction } from './publish-card';

/** Shift days read in the plant week order, so the workspaces wait for the plant's own week start (Task 1.6, A26). */
const WAITING_FOR_WEEK = (
  <p role="status" className="text-sm text-muted-foreground">
    Loading the plant week…
  </p>
);

export interface StoredWorkspaceProps {
  version: CalendarVersionView;
  refs: PlanningRefs;
  /** "Plant calendar" or "HDPE Extruder 1 · own calendar" */
  calendarName: string;
  /** the list address the parent link and Cancel return to */
  back: string;
}

const scopeOf = (version: CalendarVersionView): CalendarScope => (version.unitId ? { unitId: version.unitId } : { siteId: version.siteId });
const titleOf = (calendarName: string, version: CalendarVersionView) => `${calendarName} · Version ${version.version}`;
const badgeOf = (version: CalendarVersionView) => <VersionStateBadge state={shownVersionState(version)} inForce={version.inForce === true} />;

/** The version's cards and the preview of the stored version (nothing stored). */
function ReadBody({ version, refs, calendarName }: Omit<StoredWorkspaceProps, 'back'>) {
  const weekStart = usePlantWeekStart();
  if (!weekStart) return WAITING_FOR_WEEK;
  return (
    <div data-testid="calendar-editor" data-state={version.state}>
      <ReadOnlyVersion version={version} calendarName={calendarName} plantZone={refs.timezone} weekStart={weekStart}>
        <CalendarPreviewPanel candidate={() => ({ candidateVersionId: version.id })} unitOptions={refs.unitOptions} defaultUnitId={version.unitId ?? ''} timezone={refs.timezone} weekStart={weekStart} />
      </ReadOnlyVersion>
    </div>
  );
}

/**
 * A published version, or any version a reader opens (owner 14 Dec 2026): "Shifts & rates › <calendar> · Version n" with
 * its state, the version dropdown and, for writers, "End this override" and "New version from this" top right.
 */
export function ReadWorkspace(props: StoredWorkspaceProps) {
  const { version, calendarName, back } = props;
  const actions = (
    <>
      <CalendarVersionChoice version={version} listTo={back} />
      <PublishedVersionActions version={version} back={back} />
    </>
  );
  return (
    <ShiftsRatesSubLayout parentTo={back} title={titleOf(calendarName, version)} titleAside={badgeOf(version)} actions={actions} tabTitle={`${calendarName} · calendar version ${version.version}`}>
      <ReadBody version={version} refs={props.refs} calendarName={calendarName} />
    </ShiftsRatesSubLayout>
  );
}

/** The stored draft in the step form; Cancel and the success screen return to reading it (`?edit` dropped). */
function EditDraft({ version, refs, calendarName, onDone }: Omit<StoredWorkspaceProps, 'back'> & { onDone: () => void }) {
  const weekStart = usePlantWeekStart();
  const editor = useCalendarEditor(version, draftOf(version), scopeOf(version));
  if (!weekStart) return WAITING_FOR_WEEK;
  return (
    <CalendarStepForm editor={editor} version={version} calendarName={calendarName} plantZone={refs.timezone} weekStart={weekStart} unitOptions={refs.unitOptions} onCancel={onDone} onDone={onDone} doneLabel="Back to the draft" />
  );
}

/**
 * A draft the user may edit (`/planning/calendars/:id/edit`, owner 14 Dec 2026): read first, with the version dropdown,
 * "Publish…" (grey, its reason on hover) and "Edit" (primary) top right; "Edit" opens the step form (`?edit=1`). A refused
 * publish is the red alert on the page.
 */
export function DraftWorkspace({ onPublished, ...props }: StoredWorkspaceProps & { onPublished: (result: CalendarPublishView) => void }) {
  const { version, refs, calendarName, back } = props;
  const edit = useEditMode();
  const publisher = useCalendarEditor(version, draftOf(version), scopeOf(version));
  const actions: ReactNode = edit.editing ? undefined : (
    <>
      <CalendarVersionChoice version={version} listTo={back} />
      <PublishAction editor={publisher} version={version} calendarName={calendarName} onPublished={onPublished} />
      <Button onClick={edit.start} data-testid="calendar-edit">
        Edit
      </Button>
    </>
  );
  return (
    <ShiftsRatesSubLayout parentTo={back} title={titleOf(calendarName, version)} titleAside={badgeOf(version)} actions={actions} tabTitle={`${calendarName} · calendar version ${version.version}`}>
      <SaveRefusalAlert error={publisher.failure} timezone={refs.timezone} />
      {edit.editing ? <EditDraft key={version.id} version={version} refs={refs} calendarName={calendarName} onDone={edit.stop} /> : <ReadBody version={version} refs={refs} calendarName={calendarName} />}
    </ShiftsRatesSubLayout>
  );
}

export interface NewWorkspaceProps {
  seed: ReturnType<typeof draftOf>;
  scope: CalendarScope;
  refs: PlanningRefs;
  calendarName: string;
  back: string;
  /** opens the saved draft's page, the list address kept */
  openSaved: (saved: CalendarVersionView) => void;
}

/** `/planning/calendars/new`: the step form of a new version; Cancel returns to the list as it was left. */
export function NewWorkspace({ seed, scope, refs, calendarName, back, openSaved }: NewWorkspaceProps) {
  const navigate = useNavigate();
  const weekStart = usePlantWeekStart();
  const editor = useCalendarEditor(null, seed, scope);
  if (!weekStart) return WAITING_FOR_WEEK;
  return (
    <CalendarStepForm
      editor={editor}
      version={null}
      calendarName={calendarName}
      previewUnitId={scope.unitId}
      plantZone={refs.timezone}
      weekStart={weekStart}
      unitOptions={refs.unitOptions}
      onCancel={() => navigate(back)}
      onDone={openSaved}
      doneLabel="Open draft"
    />
  );
}
