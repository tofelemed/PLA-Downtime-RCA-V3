import type { WeekStart } from '@/api/v2/types/administration';
import type { ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import type { CalendarVersionView as Version } from '@/api/v2/types/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PersonName } from '@/features/ux-kit/labels/person-name';
import { Section } from '@/features/ux-kit/page-layout';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { useCalendarPreference } from '@/lib/dates';
import { formatShortDateTime } from '@/lib/dates/short-date';
import { effectiveFullText } from '../model/calendar-dates';
import { shownVersionState } from '../model/calendar-words';
import { versionCardHelp } from '../model/calendar-help';
import { publishedAgainText, publishedWithText } from '../model/publish-reason-text';
import { HolidaysCard, ShiftsCard } from './calendar-version-tables';

export interface CalendarVersionViewProps {
  version: Version;
  /** the plant zone: the publish time reads on the plant clock */
  plantZone: string;
  weekStart: WeekStart;
  onNewFrom: (version: Version) => void;
  /** "End this override": offered on the unit version in force (7.2a, T09) */
  onEndOverride?: (version: Version) => void;
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{term}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/** The date and its time stay on one line (UI review 52.8, as 34.2 did for "Version 2"). */
const keepTimeWithDate = (text: string) => text.replace(/ (\d{1,2}:\d{2})$/, '\u00a0$1');

/**
 * "Drafted by Bahram · Published by Reza · 28 Oct 2026 10:05" (X-4, Ask 52.1); the drafter only when the server sends
 * it. How it was published, in words from the server's fields (owner D27, UI review 52.2): "Published by Reza with loss
 * accounting policy version 2", and "· Published again: <reason>" after a re-publish with a reason; never a stored code.
 */
function PublishedLine({ version, plantZone }: { version: Version; plantZone: string }) {
  const pref = useCalendarPreference();
  const parts: ReactNode[] = [];
  const again = publishedAgainText(version);
  if (version.createdBy) parts.push(<span key="drafted">Drafted by <PersonName id={version.createdBy} /></span>);
  if (version.publishedBy) parts.push(<span key="published">Published by <PersonName id={version.publishedBy} />{publishedWithText(version)}</span>);
  if (version.publishedAt) parts.push(<span key="at">{keepTimeWithDate(formatShortDateTime(version.publishedAt, { ...pref, timeZone: plantZone }, true))}</span>);
  if (again) parts.push(<span key="again">{again}</span>);
  if (parts.length === 0) return null;
  return (
    <p className="text-sm text-muted-foreground" data-testid="published-line">
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && ' · '}
          {part}
        </span>
      ))}
    </p>
  );
}

/** The version card (ruling 16): who and when, the readers' line on a draft, and the facts with the year. */
function VersionCard({ version, plantZone, onNewFrom, onEndOverride }: Omit<CalendarVersionViewProps, 'weekStart'>) {
  const { canWriteCalendars } = useCapabilities();
  const pref = useCalendarPreference();
  const published = version.state === 'published';
  const endable = Boolean(onEndOverride) && version.unitId !== null && version.inForce === true;
  const action = published && canWriteCalendars && (
    <div className="flex flex-wrap gap-2">
      {endable && (
        <Button size="sm" variant="outline" onClick={() => onEndOverride?.(version)}>
          End this override
        </Button>
      )}
      <Button size="sm" onClick={() => onNewFrom(version)} data-testid="calendar-new-from">
        New version from this
      </Button>
    </div>
  );
  return (
    <Section
      framed
      title={`Version ${version.version}`}
      titleAside={<VersionStateBadge state={shownVersionState(version)} inForce={version.inForce === true} />}
      actions={action || undefined}
      help={versionCardHelp()}
    >
      <div className="space-y-3">
        <PublishedLine version={version} plantZone={plantZone} />
        {!published && (
          <p className="text-sm text-muted-foreground" data-testid="calendar-view-only">
            Your roles in this plant do not include calendar editing: you can view and preview this version.
          </p>
        )}
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3" data-testid={published ? 'calendar-immutable' : 'calendar-facts'}>
          <Fact term="Time zone">{version.timezone}</Fact>
          <Fact term="Production day starts">{version.operationalDayStart}</Fact>
          <Fact term="Effective">{effectiveFullText({ from: version.effectiveFrom, to: version.effectiveTo }, pref)}</Fact>
        </dl>
      </div>
    </Section>
  );
}

/**
 * A published version, or any version a reader opens (page 52 ruling 16): read-only cards, never disabled inputs —
 * "Version n" with its facts, "Shifts", and "Holidays and exclusions".
 */
export function CalendarVersionView({ version, plantZone, weekStart, onNewFrom, onEndOverride }: CalendarVersionViewProps) {
  return (
    <div className="space-y-6">
      <VersionCard version={version} plantZone={plantZone} onNewFrom={onNewFrom} onEndOverride={onEndOverride} />
      <ShiftsCard version={version} weekStart={weekStart} />
      <HolidaysCard version={version} />
    </div>
  );
}
