import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { STATES_ACCOUNTING_INFO } from '@/features/event-hub/components/states-header';

const WHAT_IT_SHOWS: HelpSection = {
  heading: 'What it shows',
  text: 'Every stop of the units in the band that overlaps the window: ongoing and ended, coded or not, micro-stops included, newest first, 20 to a page unless you choose more rows per page. A stop is an event of kind Downtime; superseded and retracted records are left out. With a schedule class chosen, only stops of that class. Times are plant time.',
};

const FIT: HelpSection = {
  heading: 'How the list fits the figures',
  lines: [
    'The list shows stops that overlap the window; the figures on Overview, Causes & Pareto and Trends sum periods starting in it, so a stop at the window’s edges can be in one and not the other',
    'A stop that started before the window is listed with its own start; the figures count it as a carry-in stop',
    'Each row shows the stop’s own whole duration, not the part inside the window, and overlapping stops are not shared out: the rows do not add up to Total downtime, and the page never adds them',
    'Micro-stops are listed; the Stops figure leaves them out',
    'A stop split in two is listed as two rows and counted once in Stops',
    'A downtime event with partial impact is listed with its full duration; the figures count its lost rate as Equivalent downtime, never as stop time. One with no impact counts in neither',
  ],
};

const COLUMNS: HelpSection = {
  heading: 'Columns',
  terms: [
    { term: 'Start', text: 'When the stop began, plant time. Opens the stop.' },
    { term: 'Duration', text: 'The stop’s duration; while it runs, “Ongoing” with the time elapsed so far. A duration means the stop has ended.' },
    { term: 'Unit · asset', text: 'The unit, with the asset under it when the stop names one; “Asset” alone when one unit is chosen.' },
    { term: 'Schedule class', text: 'Planned · Unplanned · External · Not classified (class not set yet). Left out when the band picks one class.' },
    { term: 'Reason', text: 'The reason code, “CODE · Name”, “(retired)” for a retired code. Not coded: no reason yet. Reviewed: the coding was reviewed.' },
    { term: 'States', text: `${STATES_ACCOUNTING_INFO} The investigation of the stop, when there is one. Repeat incident: repeat stops of one asset and reason, counted once in MTBF.` },
    { term: 'Source', text: 'Where the stop came from: MQTT, PI or manual entry.' },
  ],
};

const FOLLOWS: HelpSection = {
  heading: 'What the list follows',
  text: 'The units, window and schedule class from the band. The choices of products, shifts, crews and “Include micro-stops” narrow the figures on other pages, not this list: when one is carried here from another page, a note above the list says so, and the next page applies it again. Revision does not apply: stops are records, not period figures.',
};

const LEADS: HelpSection = {
  heading: 'Where the rows lead',
  terms: [
    { term: 'A row', text: 'The stop’s page; Back returns here with the same filters and view.' },
    { term: 'Code', text: 'Event writers, on an uncoded stop: the same dialog as the Event Hub list.' },
    { term: 'View accounting', text: 'The accounting statement of the stop’s period, on its own page.' },
    { term: 'Investigation', text: 'A linked investigation opens it.' },
  ],
};

const MICRO: HelpSection = {
  heading: 'Micro-stops',
  text: 'A micro-stop is a stop shorter than the micro-stop threshold of the unit’s OEE policy, set per unit and asset class; reason codes listed as process trips are never micro-stops. They are listed like any stop; the Stops figure leaves them out and they stay in run time.',
};

const MISSING: HelpSection = {
  heading: 'When rows are missing',
  terms: [
    { term: 'No stops recorded', text: 'No stop of these units overlaps the window.' },
    { term: 'A gap in the feed', text: 'Stops come from MQTT, PI and manual entry. While the feed or the state data has a gap, no stop is recorded for it; the Overview’s note says how much of the window the data covers.' },
    { term: 'A stop for an unknown unit', text: 'It waits in quarantine until an administrator binds it; then it is listed.' },
    { term: 'Verification', text: 'Shown on the stop’s page, not in this list.' },
  ],
};

const DECLARED: HelpSection = {
  heading: 'Declared plant',
  text: 'This plant declares its losses: stops carry no lost tonnes. The day’s declared loss and the stops cross-check are on the period page.',
};

/**
 * The Stop records card's one help (page 14 rulings 5, 23, 24, 27): what the list shows, how it fits the figures, each
 * column, what it follows, where rows lead, micro-stops, missing rows, and on a declared plant why stops carry no
 * tonnes. The States column's former ⓘ is in Columns, its accounting sentence word for word; no figure is printed.
 */
export function stopRecordsHelp({ declared }: { declared: boolean }): CardHelpContent {
  const sections = [WHAT_IT_SHOWS, FIT, COLUMNS, FOLLOWS, LEADS, MICRO, MISSING];
  return { eyebrow: 'Downtime analysis', title: 'About Stop records', sections: declared ? [...sections, DECLARED] : sections };
}
