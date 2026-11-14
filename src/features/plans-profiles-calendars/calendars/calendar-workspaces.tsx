import { useNavigate } from 'react-router-dom';
import type { CalendarPublishView, CalendarVersionView } from '@/api/v2/types/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import { useCalendarEditor, type CalendarScope } from '../hooks/use-calendar-editor';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { usePlantWeekStart } from '../hooks/use-plant-week-start';
import { calendarVersionPath, keepingBack } from '../model/calendar-paths';
import type { CalendarDraft } from '../model/calendar-draft';
import { CalendarEditor } from './calendar-editor';
import { CalendarPreviewPanel } from './calendar-preview-panel';
import { CalendarVersionView as ReadOnlyVersion } from './calendar-version-view';
import { PublishCard } from './publish-card';

export interface EditWorkspaceProps {
  /** the stored draft, or null on `/new` */
  version: CalendarVersionView | null;
  seed: CalendarDraft;
  scope: CalendarScope;
  refs: PlanningRefs;
  /** the list address Cancel returns to */
  back: string;
  onPublished?: (result: CalendarPublishView) => void;
}

/**
 * An editable draft (page 52 rulings 18–21): the red alert of a refused save or publish, the Details card, the Preview
 * card (the unsaved edits, else the stored draft) and, for a stored draft, the Publish card. One editor state serves all three.
 */
export function EditWorkspace({ version, seed, scope, refs, back, onPublished }: EditWorkspaceProps) {
  const navigate = useNavigate();
  const { canWriteCalendars } = useCapabilities();
  const weekStart = usePlantWeekStart();
  const editor = useCalendarEditor(version, seed, scope);
  const calendarName = scope.unitId ? refs.unitName(scope.unitId) : 'the site';
  return (
    <div className="space-y-6" data-testid="calendar-editor" data-state={version?.state ?? 'new'}>
      <SaveRefusalAlert error={editor.failure} timezone={refs.timezone} />
      <CalendarEditor
        editor={editor}
        version={version}
        plantZone={refs.timezone}
        weekStart={weekStart}
        cancelTo={back}
        onSaved={(saved) => navigate(keepingBack(calendarVersionPath(saved, canWriteCalendars), back), { replace: !version })}
      />
      <CalendarPreviewPanel candidate={editor.candidate} unitOptions={refs.unitOptions} defaultUnitId={scope.unitId ?? ''} timezone={refs.timezone} />
      {version && onPublished && <PublishCard editor={editor} version={version} calendarName={calendarName} onPublished={onPublished} />}
    </div>
  );
}

/** A published version, or a draft a reader opens (ruling 16): the read-only cards and the preview of the stored version. */
export function ViewWorkspace({ version, refs, back }: { version: CalendarVersionView; refs: PlanningRefs; back: string }) {
  const navigate = useNavigate();
  const weekStart = usePlantWeekStart();
  return (
    <div className="space-y-6" data-testid="calendar-editor" data-state={version.state}>
      <ReadOnlyVersion version={version} plantZone={refs.timezone} weekStart={weekStart} onNewFrom={(from) => navigate(keepingBack(`/planning/calendars/new?from=${from.id}`, back))} />
      <CalendarPreviewPanel candidate={() => ({ candidateVersionId: version.id })} unitOptions={refs.unitOptions} defaultUnitId={version.unitId ?? ''} timezone={refs.timezone} />
    </div>
  );
}
