import { useNavigate } from 'react-router-dom';
import type { CalendarPublishView, CalendarVersionView } from '@/api/v2/types/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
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

/** Shift days read in the plant week order, so the workspaces wait for the plant's own week start (Task 1.6, A26). */
const WAITING_FOR_WEEK = (
  <p role="status" className="text-sm text-muted-foreground">
    Loading the plant week…
  </p>
);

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
  const words = useSiteWords();
  const calendarName = scope.unitId ? refs.unitName(scope.unitId) : words('the site');
  if (!weekStart) return WAITING_FOR_WEEK;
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
  if (!weekStart) return WAITING_FOR_WEEK;
  return (
    <div className="space-y-6" data-testid="calendar-editor" data-state={version.state}>
      <ReadOnlyVersion
        version={version}
        plantZone={refs.timezone}
        weekStart={weekStart}
        onNewFrom={(from) => navigate(keepingBack(`/planning/calendars/new?from=${from.id}`, back))}
        onEndOverride={(from) => navigate(keepingBack(`/planning/calendars/new?from=${from.id}&endOverride=1`, back))}
      />
      <CalendarPreviewPanel candidate={() => ({ candidateVersionId: version.id })} unitOptions={refs.unitOptions} defaultUnitId={version.unitId ?? ''} timezone={refs.timezone} />
    </div>
  );
}
