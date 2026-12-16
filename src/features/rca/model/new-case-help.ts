import type { CardHelpContent, HelpTerm } from '@/features/ux-kit/card-help';

/**
 * The help of New investigation's cards (page 20 rulings 5, 10 and 11, owner D10; trimmed to the rules, owner 16 Dec
 * 2026). Words only: the evidence package, the ranking and the scores are the record's own.
 */
export type NewCasePath = 'standalone' | 'lossLine' | 'event';

const LOSS_LINE = 'The new investigation is linked to the loss line, with its approved impact in the evidence package.';
const TWICE = 'Linking twice is harmless: an existing link is kept.';
const STORED = 'Stored with the link: revisions, cause codes, trend window, recurrence and approved impact.';

const eyebrowOf = (path: NewCasePath) => (path === 'event' ? 'Investigate an event' : 'New investigation');

/** The rules of each path in a few short lines (owner 16 Dec 2026: "?" only for a rule); none for a plain new investigation. */
const RULES: Readonly<Record<NewCasePath, readonly string[]>> = {
  standalone: [],
  lossLine: [LOSS_LINE],
  event: [
    'Find: same asset, same reason, within ±7 days of the event, words of the title. A closed investigation cannot take a link.',
    `The link stores the evidence package; it never codes the event or changes its loss. ${TWICE}`,
  ],
};

/** "Linking rules" of the Investigation card, or undefined where nothing technical is left (no "?"). */
export function newCaseHelp(path: NewCasePath): CardHelpContent | undefined {
  const lines = RULES[path];
  if (lines.length === 0) return undefined;
  return { eyebrow: eyebrowOf(path), title: 'Linking rules', sections: [{ heading: 'Rules', lines }] };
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
