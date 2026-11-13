import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { STATES_ACCOUNTING_INFO } from '../components/states-header';

/** The page name above every card help of the Event Hub list (cross-page ruling C-1). */
const EYEBROW = 'Event Hub';

/** Who records and codes stops: the event writers' roles, in words (the read-only chip's reason and the list help). */
export const EVENT_WRITERS_TEXT = 'Stops are recorded and coded by operators, production engineers, reliability engineers and manager approvers.';

/** Why no shift is offered (the window select's description, page 29 ruling 4). */
const NO_UNIT_SHIFT_HINT = 'Choose one unit to pick a shift.';
const SEVERAL_UNITS_SHIFT_HINT = 'Shifts are listed for one unit at a time.';

/** A plant that accounts by day has no downtime figure for a window shorter than a day, so those presets are not offered. */
export const DAY_GRAIN_HINT = 'This plant accounts losses by production day, so windows shorter than a day are not offered.';

/** What the window select does not offer and why: the shift sentence by unit count, then the day-grain one; null when all is offered. */
export function windowHint(unitCount: number, isDay: boolean): string | null {
  const shift = unitCount === 1 ? null : unitCount === 0 ? NO_UNIT_SHIFT_HINT : SEVERAL_UNITS_SHIFT_HINT;
  return [shift, isDay ? DAY_GRAIN_HINT : null].filter(Boolean).join(' ') || null;
}

export interface WindowFiguresHelpInput {
  /** how many calculation runs the downtime figure is based on */
  runs: number;
  provisional: boolean;
  declared: boolean;
}

const runsText = (runs: number) => `based on ${runs} calculation ${runs === 1 ? 'run' : 'runs'}`;

/** "About window figures" (page 29 rulings 6–8, sample.html). */
export function windowFiguresHelp({ runs, provisional, declared }: WindowFiguresHelpInput): CardHelpContent {
  const toCode = declared
    ? { term: 'Production loss days to code', text: 'Production loss days of these units in the window without a reason. "100+" when more than 100' }
    : { term: 'Stops to code', text: 'Stops of these units in the window without a reason. "100+" when more than 100' };
  const status = provisional ? 'Provisional: draft revisions are included' : 'Approved: every period counted is approved';
  return {
    eyebrow: EYEBROW,
    title: 'About window figures',
    sections: [
      { heading: 'What it shows', text: 'How much stopped time the chosen units had in the band’s window, and how many events still wait for a reason.' },
      {
        heading: 'Figures',
        terms: [
          {
            term: 'Total downtime',
            text: 'The union of stop time of the calculated periods that start in the window: every class (planned, unplanned, external, not classified), micro-stops included. The same figure as Total downtime on the Downtime overview; its class breakdowns leave micro-stops out unless they are ticked',
          },
          toCode,
        ],
      },
      {
        heading: 'Why the list can differ',
        text: 'The figure counts calculated periods starting in the window; the list shows every event overlapping it. A stop that runs across the window’s edge, or sits in a period not calculated yet, is listed but counted differently. Slowdowns and quality losses are never added to the stop time.',
      },
      { heading: 'Where the figures lead', text: '"Stops" lists the stops of these units and this window below (other filters cleared). "List" applies To code.' },
      { heading: 'Data basis', text: `${status} · ${runsText(runs)}. Incomplete when some periods of the window are not calculated yet.` },
    ],
  };
}

/** "About current stops" (page 29 ruling 9, sample.html). */
export function currentStopsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About current stops',
    sections: [
      { heading: 'What it shows', text: 'The stops of the chosen units that are running now, whatever the window. Refreshed every 30 seconds.' },
      {
        heading: 'On each card',
        terms: [
          { term: 'Ongoing', text: 'Time since the stop began, as of the last refresh' },
          { term: 'Since', text: 'When it began, on the plant clock' },
          { term: 'Reason', text: 'Its reason, or "Not coded"' },
        ],
      },
      {
        heading: 'What you can do',
        text: '"Open" shows the stop. Operators, production engineers, reliability engineers and manager approvers can close a stop and code it here. Other open events (a slowdown, a quality loss) are in the list below with "Ongoing" in Duration; "Ongoing only" finds them.',
      },
    ],
  };
}

export interface EventListHelpInput {
  /** declared plant (or a production loss row is listed): the Declared loss column */
  declared: boolean;
  /** the plant accounts by production day: no window shorter than a day */
  dayGrain: boolean;
}

const DECLARED_TERM = {
  term: 'Declared loss (t)',
  text: 'Declared plants: the shortfall the OT system declared for the day, with its planned and actual output. A stop adds no loss of its own there',
};

function listColumns(declared: boolean) {
  return [
    { term: 'Duration', text: 'How long it lasted, or "Ongoing" and the time so far; a production loss covers its production day' },
    { term: 'Kind', text: 'Downtime (a stop), slowdown, quality loss, production output, production loss…, with its schedule class' },
    { term: 'Reason', text: 'The reason code, or "Not coded" with Code' },
    ...(declared ? [DECLARED_TERM] : []),
    { term: 'States', text: `${STATES_ACCOUNTING_INFO} The investigation, a repeat incident, and View accounting` },
    { term: 'Source', text: 'Where the event came from: MQTT, PI, Manual, Derived or Imported' },
  ];
}

/** "About the event list" (page 29 ruling 11, sample.html). */
export function eventListHelp({ declared, dayGrain }: EventListHelpInput): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the event list',
    sections: [
      {
        heading: 'What it shows',
        text: 'Every event of the chosen units that overlaps the window, newest first, 20 a page. Replaced (superseded) and retracted events show only when State asks for them. A row opens the event.',
      },
      { heading: 'Columns', terms: listColumns(declared) },
      {
        heading: 'Selection',
        text: 'Merge joins two or more events of one unit (never a production loss day). Bulk code gives the ticked events one reason after a preview; a reason for the change is kept. Code all matching takes every event the filters match at that moment.',
      },
      { heading: 'Window', text: [SEVERAL_UNITS_SHIFT_HINT, dayGrain ? DAY_GRAIN_HINT : null].filter(Boolean).join(' ') },
      {
        heading: 'Who can change events',
        text: 'Operators, production engineers, reliability engineers and manager approvers record, code, close, merge and split events; only engineers and manager approvers split one across several reasons.',
      },
    ],
  };
}
