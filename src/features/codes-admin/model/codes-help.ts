import type { CodeLibraryPath } from '@/api/v2/types/codes-admin';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { pageNameOf } from '@/features/auth/navigation-items';
import { sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { LIBRARIES, singularLabel } from './code-fields';

const EYEBROW = 'Configuration';

/** Where root causes live, today's ⓘ sentence of the library card word for word (page 50 ruling 9). */
export const CAUSES_INFO = `Root causes for investigations are kept in ${pageNameOf('/master-data/rca/templates')} › ${sectionNameOf('/master-data/rca/causes')}.`;

/** Today's ⓘ sentence of the default mappings card and its dialog, word for word. */
export const VERSIONS_INFO = 'Each save is the next version of the mapping; earlier versions stay for past events.';

/** Today's ⓘ sentence of the New code dialog, now its description (page 50 ruling 23). */
export const CREATE_INFO = 'Codes are live as soon as they are created. Every later change is a new version.';

/** Which default a new coding takes, in order (DECISIONS 2026-10-18 item 8). */
export const PRECEDENCE_LINES: readonly string[] = [
  '1. A value someone states on the stop wins.',
  "2. Else the reason code's default: a default mapping in force, else the value set on the code.",
  '3. Else active Coding default rules fill what is still open.',
  "4. Else the event type's default.",
];

const OTHER_LIBRARIES: HelpSection = {
  heading: 'The other libraries',
  terms: [
    { term: 'Impact codes', text: 'The cost per hour is used only where no approved valuation rate exists.' },
    { term: 'OEE codes', text: 'A flat list of OEE loss codes.' },
    { term: 'Failure code groups', text: "Failure class → problem → cause → remedy. A stop's failure detail uses the Failure dictionary, not these groups." },
    { term: 'Loss categories', text: 'Their order in reports.' },
  ],
};

const CHANGES: HelpSection = {
  heading: 'Changes',
  text: "A new code is live at once; every later save is the next version. Retiring ends the code's validity now: it is no longer offered, and stops coded with it keep it.",
};

function shows(library: CodeLibraryPath): HelpSection {
  const name = LIBRARIES[library].label.toLowerCase();
  const view = LIBRARIES[library].hierarchical
    ? `The plant's ${name} as a tree: 20 top-level codes per page, sub-codes when a code is opened. Search finds a code at any depth.`
    : `The plant's ${name} as a table, 20 per page, sorted by code. Search finds a code by code or name.`;
  return { heading: 'What it shows', text: `${view} Retired codes show only with Show retired.` };
}

function whatItDoes(library: CodeLibraryPath): HelpSection[] {
  if (library !== 'reason-codes') return [OTHER_LIBRARIES];
  return [
    { heading: 'What a reason code does', text: 'A stop is coded with a leaf of this tree. The code proposes a schedule class, an OEE component and an impact code for new codings. Idle time is not counted in OEE.' },
    { heading: 'Which default applies', lines: PRECEDENCE_LINES },
    OTHER_LIBRARIES,
  ];
}

/** "About reason codes" (and per library): what it shows, what a code does, changes, root causes (page 50 ruling 9). */
export function libraryHelp(library: CodeLibraryPath): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: `About ${LIBRARIES[library].label.toLowerCase()}`,
    sections: [shows(library), ...whatItDoes(library), CHANGES, { heading: 'Root causes', text: CAUSES_INFO }],
  };
}

/** "About this code" on the code page's Details card (eyebrow: the library's singular, C-1). */
export function codeDetailsHelp(library: CodeLibraryPath): CardHelpContent {
  return {
    eyebrow: singularLabel(library),
    title: 'About this code',
    sections: [
      { heading: 'What it shows', text: "The code's fields, its classification defaults and its place in the tree. Saving makes the next version, live at once for new codings." },
      { heading: 'Which default applies', text: 'A default mapping in force replaces a value set here. A value someone states on the stop always wins; stored stops keep their classification.', lines: PRECEDENCE_LINES },
      { heading: 'Retire', text: "Ends the code's validity now. A code with active sub-codes cannot be retired; retire or move them first." },
    ],
  };
}

/** "About default mappings": today's ⓘ sentence and the precedence. */
export function mappingsHelp(): CardHelpContent {
  return {
    eyebrow: 'Reason code',
    title: 'About default mappings',
    sections: [
      { heading: 'What it shows', text: `Every version of the reason code's default schedule class, OEE component and impact code, with who saved it. ${VERSIONS_INFO}` },
      { heading: 'Which default applies', text: 'The version in force replaces the value set on the code.', lines: PRECEDENCE_LINES },
      { heading: 'Changes', text: 'A new version applies to new codings at once, without a second person; stored stops keep their classification.' },
    ],
  };
}

/** "About the effect on the last 30 days": the basis of the count and of the events link (ruling 21). */
export function effectHelp(): CardHelpContent {
  return {
    eyebrow: 'Reason code',
    title: 'About the effect on the last 30 days',
    sections: [
      { heading: 'What it shows', text: 'How many events in your units were coded with this reason in the last 30 days, how they are classified today, and how many the default in force now would classify differently.' },
      { heading: 'Open these events', text: 'Opens the event list for this reason, your units and the last 30 days. The list shows the events that overlap the window, so it can differ slightly from the count.' },
      { heading: 'Stored events', text: 'Stored events keep their classification; defaults apply to new codings.' },
    ],
  };
}

/** "About the version history" of a code: one row per version, who saved it, what changed. */
export function codeVersionsHelp(library: CodeLibraryPath): CardHelpContent {
  return {
    eyebrow: singularLabel(library),
    title: 'About the version history',
    sections: [
      { heading: 'What it shows', text: 'Every version of the code, newest first: when it was valid, who saved it and what changed against the version before.' },
      { heading: 'In force', text: 'The version whose validity holds now. A retired code has none.' },
      { heading: 'Who', text: 'The person who saved the version; "Former user" when they are no longer a member of the plant.' },
    ],
  };
}
