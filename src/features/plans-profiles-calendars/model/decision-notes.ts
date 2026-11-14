/** One short note per tab about what is not decided or not automatic yet (plain language, no codes). */
export interface DecisionNote {
  id: string;
  label: string;
  text: string;
}

const NOTES: Readonly<Record<string, DecisionNote>> = {
  profiles: {
    id: 'valuation',
    label: 'rates and valuation',
    text: 'Rates are entered in USD or IRR. Losses are valued only after finance approves a valuation policy. Plans need approved rates: there is no default rate.',
  },
};

/** The note of a tab, or null (Plans, Calendars & crews (page 52: its words are in the card helps) and the other Profiles tabs have none). */
export const decisionNoteOf = (tab: string): DecisionNote | null => NOTES[tab] ?? null;
