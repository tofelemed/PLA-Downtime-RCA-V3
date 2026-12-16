import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Audit log';

/** The window's total and charts: every entry, per plant day (owner 16 Dec 2026: data basis only). */
const WINDOW_TOTAL = 'Every entry of the window, sign-ins and views included, per plant day.';

/** The Entry list's "?" (owner 16 Dec 2026: data basis and hard rules only, a few lines). */
export function entriesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the entry list',
    sections: [
      { heading: 'Total and charts', text: `${WINDOW_TOTAL} The filters apply to the list and the export only.` },
      { heading: 'Kept for', text: 'Entries are kept 30 days; older ones are deleted. Nobody edits or deletes an entry.' },
      { heading: 'Sign-ins and views', text: 'Listed when "Include sign-ins and views" is on, or when the Action filter picks one.' },
      { heading: 'Export', text: 'The filtered entries as CSV, at most 10,000 rows, with UTC and plant times.' },
    ],
  };
}

/** Investigations / Tasks on Work summary: what is counted and when an item is open or overdue (server rules). */
export function workItemsHelp(kind: 'investigations' | 'tasks'): CardHelpContent {
  const rule =
    kind === 'investigations'
      ? 'Open: not Closed or Published. Overdue: open after its target close day.'
      : 'Open: not Completed or Cancelled. Overdue: open after its due date.';
  return {
    eyebrow: EYEBROW,
    title: kind === 'investigations' ? 'About investigations' : 'About tasks',
    sections: [
      { heading: 'Counted', text: 'Created in the window, in the units you can see, per plant day.' },
      { heading: 'Open and overdue', text: rule },
    ],
  };
}

/** Audit activity on Work summary. */
export function auditActivityHelp(): CardHelpContent {
  return { eyebrow: EYEBROW, title: 'About audit activity', sections: [{ heading: 'Counted', text: WINDOW_TOTAL }] };
}
