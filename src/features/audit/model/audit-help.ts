import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Audit log';

/** The Activity card's meaning, corrected to plant days (page 63 ruling 5). */
export const ACTIVITY_INFO = 'Entries per day (plant days), by action and by record type in the selected period. Search, action and record filters apply to the entries list and the export only.';
/** Work summary's scope, word for word. */
export const SCOPE_INFO = 'Records created on the chosen dates, for every unit you can see. Counts follow your access in the selected plant.';

export function activityHelp(asOf: string | null): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About activity',
    sections: [
      { heading: 'What it shows', text: ACTIVITY_INFO },
      { heading: 'Counted', text: asOf ? `As of ${asOf}. The counts follow the period only.` : 'The counts follow the period only.' },
    ],
  };
}

export function entriesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the entry list',
    sections: [
      {
        heading: 'What it shows',
        text: 'Every change made through the app to this plant’s records, sign-ins and sign-outs, refused requests and reads of raw source deliveries, each with who, when and the record; newest first, 20 per page. Sign-ins, sign-outs and views show when "Include sign-ins and views" is on, or when the Action filter picks one of them.',
      },
      { heading: 'Kept for', text: 'Entries are kept 30 days; older ones are deleted. Nobody edits or deletes an entry.' },
      { heading: 'Record histories', text: 'Periods, approvals and investigations keep their own trail, with reasons, on the record’s History.' },
      { heading: 'Export', text: 'The filtered entries as CSV, at most 10,000 rows, with UTC and plant times.' },
      { heading: 'Who reads it', text: 'Plant and organization administrators, super administrators and manager approvers, for this plant only.' },
    ],
  };
}

export function entryHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the entry',
    sections: [
      {
        heading: 'Facts',
        terms: [
          { term: 'Action', text: 'In the band: what was done, created, changed, deleted, signed in, refused.' },
          { term: 'Record type', text: 'In the band: what it was done to; its page opens from there where it has one.' },
          { term: 'Time', text: 'When it was recorded, on the plant clock.' },
          { term: 'User', text: 'Who acted; "Unknown user" when the account no longer exists.' },
          { term: 'Summary', text: 'The change in words as it was recorded, or "Not recorded".' },
        ],
      },
    ],
  };
}

export function workSummaryHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About work summary',
    sections: [
      { heading: 'What it counts', text: SCOPE_INFO },
      { heading: 'Why the counts open no list', text: 'The Tasks and RCA lists do not filter by creation date, so their totals would differ from these counts. Open the list from the card head to work on the records.' },
    ],
  };
}
