import type { WeekStart } from '@/api/v2/types/administration';
import type { ReactNode } from 'react';
import type { CalendarVersionView as Version } from '@/api/v2/types/calendars';
import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { PersonName } from '@/features/ux-kit/labels/person-name';
import { useCalendarPreference } from '@/lib/dates';
import { formatShortDateTime } from '@/lib/dates/short-date';
import { TableCard } from '../components/table-card';
import { effectiveFullText } from '../model/calendar-dates';
import { versionCardHelp } from '../model/calendar-help';
import { publishedAgainText, publishedWithText } from '../model/publish-reason-text';
import { HolidaysCard, ShiftsCard } from './calendar-version-tables';

export interface CalendarVersionViewProps {
  version: Version;
  /** "Plant calendar" or "HDPE Extruder 1 · own calendar" */
  calendarName: string;
  /** the plant zone: the publish time reads on the plant clock */
  plantZone: string;
  weekStart: WeekStart;
}

/** The date and its time stay on one line (UI review 52.8). */
const keepTimeWithDate = (text: string) => text.replace(/ (\d{1,2}:\d{2})$/, ' $1');

/**
 * Who drafted and published the version and when, as fact rows (X-4, Ask 52.1); how it was published in words from the
 * server's fields (owner D27): "Reza with loss accounting policy version 2", and "Published again: <reason>".
 */
function usePeopleFacts(version: Version, plantZone: string): RecordFact[] {
  const pref = useCalendarPreference();
  const facts: RecordFact[] = [];
  const again = publishedAgainText(version);
  if (version.createdBy) facts.push({ label: 'Drafted by', value: <PersonName id={version.createdBy} /> });
  if (version.publishedBy) facts.push({ label: 'Published by', value: <span><PersonName id={version.publishedBy} />{publishedWithText(version)}</span> });
  if (version.publishedAt) facts.push({ label: 'Published', value: keepTimeWithDate(formatShortDateTime(version.publishedAt, { ...pref, timeZone: plantZone }, true)) });
  if (again) facts.push({ label: 'Published again', value: again.replace(/^Published again: /, '') });
  return facts;
}

/** The version's facts (owner 14 Dec 2026: label and value rows): its calendar, clock, day start and days, then who and when. */
function VersionFactsCard({ version, calendarName, plantZone }: Omit<CalendarVersionViewProps, 'weekStart'>) {
  const pref = useCalendarPreference();
  const people = usePeopleFacts(version, plantZone);
  const facts: RecordFact[] = [
    { label: 'Calendar', value: calendarName },
    { label: 'Time zone', value: version.timezone },
    { label: 'Day starts', value: version.operationalDayStart },
    { label: 'Effective', value: effectiveFullText({ from: version.effectiveFrom, to: version.effectiveTo }, pref) },
    ...people,
  ];
  return (
    <TableCard title={`Version ${version.version}`} help={versionCardHelp()} testId={version.state === 'published' ? 'calendar-immutable' : 'calendar-facts'}>
      <RecordFacts facts={facts} testId="published-line" />
    </TableCard>
  );
}

/**
 * A stored version read (owner 14 Dec 2026): the facts card, "Shifts", and "Holidays and exclusions", stacked full width;
 * never disabled inputs. `children` (the preview) follows them.
 */
export function CalendarVersionView({ version, calendarName, plantZone, weekStart, children }: CalendarVersionViewProps & { children?: ReactNode }) {
  return (
    <div className="space-y-4">
      <VersionFactsCard version={version} calendarName={calendarName} plantZone={plantZone} />
      <ShiftsCard version={version} weekStart={weekStart} />
      <HolidaysCard version={version} />
      {children}
    </div>
  );
}
