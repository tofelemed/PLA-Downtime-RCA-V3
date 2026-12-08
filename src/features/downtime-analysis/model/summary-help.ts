import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import { CALENDAR_TILES, CONTROLLABLE_TILE, HEADLINE_METRICS, OTHER_METRICS, SPLIT_METRICS, tilesOf, type TileSpec } from './kpi-display';

export interface SummaryHelpInput {
  /** the figures as the tiles show them ("7 d 16 h"), by metric; null or absent where a tile shows "—" */
  figures: Readonly<Record<string, string | null | undefined>>;
  /** runs, policy, coverage and as-of in words (`snapshotBasisText`); null while unknown */
  basis: string | null;
}

/** Total downtime and the stop time split that makes it up, in the identity's order. */
const IDENTITY = ['downtime_total', ...SPLIT_METRICS];

const WHAT_IT_SHOWS =
  'How much the units in the band stopped in the window, how much of that stop time has a reason code, and how available the units were: the stored period figures for the units, window, schedule class and revision in the band. Current stops, beside this card, are live: what is stopped now, whatever the window.';

/** "Now: 7 d 16 h = 28 h 50 min + …" with the shown figures; null when one of them is "—". */
function nowLine(figures: SummaryHelpInput['figures']): string | null {
  const values = IDENTITY.map((metric) => figures[metric]);
  if (values.some((value) => !value)) return null;
  const [total, ...parts] = values;
  return `Now: ${total} = ${parts.join(' + ')} (each rounded as shown)`;
}

function fitTogether(figures: SummaryHelpInput['figures']): HelpSection {
  const now = nowLine(figures);
  return {
    heading: 'How the figures fit together',
    lines: [
      'Total downtime = Planned + Unplanned + External + Not classified + Micro-stops: each stop second once, charged to one cause (overlapping stops share their time)',
      ...(now ? [now] : []),
      'Maintenance overrun is part of Unplanned',
      'Scheduled time − Downtime in schedule = run time; Scheduled availability = run time ÷ scheduled time',
      'Controllable availability = run time ÷ (scheduled time − stop time classed external)',
      'Onstream factor = (calendar time − Total downtime) ÷ calendar time',
      'Stop time coded = coded stop time ÷ stop time, micro-stops and time starved by an upstream stop left out',
      'Equivalent downtime is lost rate expressed as time: never added to stop time or to Stops',
      'Each figure is added up over the window’s periods before it reaches this page; the page adds nothing',
    ],
  };
}

const termOf = (tile: TileSpec): HelpTerm => ({ term: tile.title, text: tile.note });

/** Every figure of the card in display order, its definition word for word (`kpi-display.ts`). */
function figures(): HelpSection {
  const tiles = [...tilesOf(HEADLINE_METRICS), CONTROLLABLE_TILE, ...tilesOf(SPLIT_METRICS), ...tilesOf(OTHER_METRICS)];
  return { heading: 'Figures', terms: tiles.map(termOf) };
}

const WHERE_THEY_LEAD: HelpSection = {
  heading: 'Where the figures lead',
  terms: [
    {
      term: 'Stop records',
      text: 'Stops & timeline › Stop records: the stops of the same units, window and schedule class, every coding state, micro-stops included; the class tiles open it with their class. It lists stops overlapping the window while the figures sum periods starting in it, so edges can differ; it does not carry products, shifts, crews or “Include micro-stops”.',
    },
    { term: 'To code', text: 'Event Hub “To code”: the uncoded stops of the same units and window, with Code for event writers.' },
    {
      term: 'No link',
      text: 'Micro-stops, Equivalent downtime and Maintenance overrun: no list filter holds only these stops yet. Calendar MTBF: there is no list of failures yet.',
    },
    { term: 'Plans', text: 'In the note, for periods no approved plan or declared target covers (roles that open Plans).' },
  ],
};

const MICRO_STOPS: HelpSection = {
  heading: 'Micro-stops',
  text: 'A micro-stop is a stop shorter than the micro-stop threshold of the unit’s OEE policy, set per unit and asset class; reason codes listed as process trips are never micro-stops. Micro-stops stay in run time: they are not in Stops and are not failures. Total downtime always includes their time; the trend leaves them out unless “Include micro-stops” is ticked. With a schedule class chosen, Total downtime and Stops are that class’s and follow the same tick.',
};

const WHEN_MISSING: HelpSection = {
  heading: 'When figures are missing',
  terms: [
    { term: '— · Not available', text: 'No value is stored for the window; the reason is under the tile, or once under its row, e.g. “No completed stops in the window”, “No state data covers this window” (never 0 %), “No failures in the window”.' },
    { term: 'Not split by schedule class', text: 'With a schedule class chosen only Total downtime, Stops and that class’s own figure have a value.' },
    { term: 'Totals are incomplete', text: 'The share of periods calculated and how many are missing: periods without a calculation are left out of every figure above.' },
    { term: 'Data covers … of the window', text: 'Time without state data is not counted as scheduled or available time, nor in MTBF.' },
    { term: 'No approved plan or declared target covers this period', text: 'Those periods have neither an approved plan nor, on a unit that declares its losses, a declared target.' },
    { term: 'Not classed planned or unplanned', text: 'The planned / unplanned split is incomplete until those stops get a class.' },
    { term: 'No calculated period in this window', text: 'No calculated period of these units starts in the window; the calendar basis can still show the days.' },
    { term: 'Above 100 %', text: 'Kept as an exception, never capped.' },
  ],
};

function calendarBasis(): HelpSection {
  const definitions = CALENDAR_TILES.map((tile) => `${tile.title}: ${tile.note}`).join(' · ');
  return {
    heading: 'Calendar basis',
    text: `Units and days without a calculated period (no plan or calendar) are computed from their recorded stops only (no flow propagation, so time starved by an upstream stop is not counted, unlike the figures above) over 24 h of calendar time per production day and shown under their own badge, never added to the figures above (its Total downtime is a sum of its own). ${definitions}. Left out with “Approved only”, with products, shifts or crews, or with a schedule class; the line in its place says which.`,
  };
}

/**
 * The Downtime summary's one help dialog (page 13 ruling 10, owner D10): every tile's definition word for word, the
 * identity with the figures as shown, where each figure leads or why it does not, the micro-stop rule and its source
 * (no threshold value, ruling 27), the missing-data rules, the calendar basis and the data basis.
 */
export function summaryHelp({ figures: shown, basis }: SummaryHelpInput): CardHelpContent {
  const sections: HelpSection[] = [
    { heading: 'What it shows', text: WHAT_IT_SHOWS },
    fitTogether(shown),
    figures(),
    WHERE_THEY_LEAD,
    MICRO_STOPS,
    WHEN_MISSING,
    calendarBasis(),
    ...(basis ? [{ heading: 'Data basis', text: `${basis}. The trend below uses the same runs.` }] : []),
  ];
  return { eyebrow: 'Downtime analysis', title: 'About the downtime summary', sections };
}
