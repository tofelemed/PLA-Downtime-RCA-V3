/** One short note per tab about what is not decided or not automatic yet (plain language, no codes). */
export interface DecisionNote {
  id: string;
  label: string;
  text: string;
}

/** Every tab's note has moved into its card help (pages 52, 53); kept for its tests until deletion is approved. */
const NOTES: Readonly<Record<string, DecisionNote>> = {};

/** The note of a tab, or null (Plans, Calendars & crews (page 52: its words are in the card helps) and the other Profiles tabs have none). */
export const decisionNoteOf = (tab: string): DecisionNote | null => NOTES[tab] ?? null;
