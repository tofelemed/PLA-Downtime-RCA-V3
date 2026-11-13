import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';

/**
 * The help of New investigation's three cards (page 20 rulings 5, 10 and 11, owner D10): the former header sentences
 * and section descriptions word for word, then what each field, row and match means. Words only: the evidence package,
 * the ranking and the scores are the record's own.
 */
export type NewCasePath = 'standalone' | 'lossLine' | 'event';

const STANDALONE = 'The investigation starts as Draft. Link events, approved loss lines or work orders from it afterwards.';
const LOSS_LINE = 'The new investigation is linked to the loss line, with its approved impact in the evidence package.';
const EVENT = 'Add the event to an existing investigation or open a new one. The link stores the evidence package; it never codes the event or changes its loss.';
const TWICE = 'Linking twice is harmless: an existing link is kept.';
const STORED = 'Stored with the link: revisions, cause codes, trend window, recurrence and approved impact.';

const eyebrowOf = (path: NewCasePath) => (path === 'event' ? 'Investigate an event' : 'New investigation');

const FIELDS: readonly HelpTerm[] = [
  { term: 'Title', text: 'Required, up to 255 characters.' },
  { term: 'Problem statement', text: 'What happened, where and when: facts only, no names or blame.' },
  { term: 'Priority', text: 'Low, Medium, High or Critical, chosen by the team. A new investigation starts at Medium.' },
  { term: 'Target close date', text: 'A plant day by which the team means to close the investigation.' },
];

const unitTerm = (path: NewCasePath): HelpTerm => ({
  term: 'Unit',
  text: path === 'event' ? 'The event’s unit, shown in the band above.' : 'The whole plant, or one unit. The whole plant needs a whole-plant grant in your role.',
});

const LATER_FIELDS: readonly HelpTerm[] = [
  {
    term: 'Consequence class',
    text: 'Actual or potential consequence; sets the methods and team the investigation needs. Optional: “Not classified” stays valid until the investigation is accepted, and it can be set later on the Overview.',
  },
  { term: 'Template', text: 'Its logic tree is copied into the investigation. Disabled when the plant has no active template.' },
];

const EVENT_FIELDS: readonly HelpTerm[] = [
  { term: 'New or existing', text: 'Open a new investigation for the event, or add the event to an investigation already open.' },
  {
    term: 'Find the investigation',
    text: 'Same asset (on when the event has an asset), Same reason (when the event is coded), Within ±7 days of the event, and a search of the titles. A closed investigation is listed but cannot take a link: reopen it before linking.',
  },
  { term: 'Why this link', text: 'An optional note, up to 2,000 characters, kept with the link.' },
];

const fieldsOf = (path: NewCasePath): HelpSection => ({
  heading: 'Fields',
  terms: [...FIELDS, unitTerm(path), ...LATER_FIELDS, ...(path === 'event' ? EVENT_FIELDS : [])],
});

const START: Readonly<Record<NewCasePath, HelpSection | null>> = {
  standalone: null,
  lossLine: {
    heading: 'Starting from a loss line',
    text: `${LOSS_LINE} If that link is refused, the investigation is still saved and the page says how to link the line from Links.`,
  },
  event: { heading: 'Starting from an event', text: `${EVENT} ${TWICE} The link note is kept with the link.` },
};

/** "About new investigations": the Investigation card of each path (ruling 5). */
export function newCaseHelp(path: NewCasePath): CardHelpContent {
  const start = START[path];
  return {
    eyebrow: eyebrowOf(path),
    title: 'About new investigations',
    sections: [
      { heading: 'What it does', text: `${STANDALONE} Its status then moves only through the workflow on the investigation.` },
      fieldsOf(path),
      ...(start ? [start] : []),
      {
        heading: 'Who may open',
        text: 'Reliability engineers and manager approvers. Whoever opens an investigation cannot later approve its closure: the approver must be independent of the investigation.',
      },
    ],
  };
}

const EVIDENCE_ROWS: readonly HelpTerm[] = [
  { term: 'Event revisions', text: 'How many revisions of the event the package holds.' },
  { term: 'Cause', text: 'The event’s reason code and failure mode as coded now; “Not coded” when it has none.' },
  { term: 'Trend window', text: 'The time around the event whose signals are kept, and how many signals.' },
  {
    term: 'Recurrence (90 d)',
    text: 'Stops and failure work orders with the same asset, or the same reason, in the 90 days before the event’s start, one per occurrence; “—” when the event has no asset or no reason.',
  },
  {
    term: 'Approved impact',
    text: 'Approved loss lines of this cause in approved periods, per kind and unit; the value in the view named, only for roles that see money. The lines themselves are behind the event page’s accounting link. Its value follows the valuation rule in force when the periods were approved; draft and in-review figures are never included.',
  },
];

/** "About the evidence package" (ruling 10). */
export function evidencePackageHelp(): CardHelpContent {
  return {
    eyebrow: eyebrowOf('event'),
    title: 'About the evidence package',
    sections: [
      { heading: 'What it is', text: `${STORED} It is frozen when the link is made: its values read “at link time”.` },
      { heading: 'Rows', terms: EVIDENCE_ROWS },
      { heading: 'Counts', text: 'The revision and recurrence counts are kept with the evidence; no list reproduces their rule, so they do not open one.' },
    ],
  };
}

const LESSONS: readonly HelpTerm[] = [
  { term: 'Verified practice', text: 'The investigation’s actions were verified effective: a fix to consider here.' },
  { term: 'Caution: not effective', text: 'The fix was verified not effective: a warning, not a success.' },
  { term: 'Not verified', text: 'The investigation closed without an effective verdict; treat the fix as unproven.' },
];

/** "About similar past investigations" (ruling 11). */
export function similarHelp(): CardHelpContent {
  return {
    eyebrow: eyebrowOf('event'),
    title: 'About similar past investigations',
    sections: [
      {
        heading: 'What it shows',
        text: 'Knowledge entries of closed investigations that match this event, best first, up to five; published entries come before unpublished ones of the same match. Check them before choosing new or existing, and when wording the problem statement.',
      },
      {
        heading: 'How entries match',
        text: 'Matching is rule-based, not AI: the same failure mode counts most, then the same asset, the same reason, similar words and the same unit. Each entry names what matched.',
      },
      { heading: 'Lesson', terms: LESSONS },
      { heading: 'Record quality', text: 'How complete the investigation record is, out of 100, from its parts: a completeness score, not a verdict on the fix.' },
    ],
  };
}
