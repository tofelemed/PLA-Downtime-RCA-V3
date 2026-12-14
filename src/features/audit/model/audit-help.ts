import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Audit log';

/** Work summary's scope, word for word. */
export const SCOPE_INFO = 'Records created on the chosen dates, for every unit you can see. Counts follow your access in the selected plant.';

/** The Activity card's "?" (owner 14 Dec 2026: hard rules only): what the counts follow. */
export function activityHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About activity',
    sections: [{ heading: 'Counted', text: 'Every entry of the window, per plant day, by action and by record type. Search, user, action and record filters apply to the entry list and the export only.' }],
  };
}

/** The entry list's "?": the trail's hard rules (kept 30 days, nobody edits, sign-ins behind the switch, export limit). */
export function entriesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the entry list',
    sections: [
      { heading: 'Kept for', text: 'Entries are kept 30 days; older ones are deleted. Nobody edits or deletes an entry.' },
      { heading: 'Sign-ins and views', text: 'Shown when "Include sign-ins and views" is on, or when the Action filter picks one of them.' },
      { heading: 'Export', text: 'The filtered entries as CSV, at most 10,000 rows, with UTC and plant times.' },
    ],
  };
}

export function workSummaryHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About work summary',
    sections: [
      { heading: 'What it counts', text: SCOPE_INFO },
      { heading: 'Why the counts open no list', text: 'The Tasks and RCA lists do not filter by creation date, so their totals would differ from these counts.' },
    ],
  };
}
