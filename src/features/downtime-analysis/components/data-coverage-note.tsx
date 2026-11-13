/**
 * Owner decision 2026-10-19 "Unknown time is never available time": the server leaves time without state data out of
 * scheduled time, availability and MTBF. The coverage line itself is a clause of the card's one warning note
 * (`SummaryNote`, page 13 ruling 11, page 17 ruling 7); what it means is said in the card's help, in these words.
 * `hasUnknownStateTime` (when the clause applies) is in `model/kpi-display.ts`.
 */
export const UNKNOWN_TIME_INFO = 'Time without state data is not counted as scheduled or available time, nor in MTBF.';
