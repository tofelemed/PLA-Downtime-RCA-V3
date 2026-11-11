import type { ReactNode } from 'react';

/** One figure (or column) and what it means. */
export interface HelpTerm {
  term: string;
  text: ReactNode;
}

/** A titled part of a card's help: a paragraph, formula lines, a list of figure meanings, or several of them. */
export interface HelpSection {
  heading: string;
  text?: ReactNode;
  /** short lines read one under the other, e.g. how the figures fit together */
  lines?: readonly ReactNode[];
  terms?: readonly HelpTerm[];
}

/** Everything that explains one card (owner D10, 12 Nov 2026): opened from the card's help button. */
export interface CardHelpContent {
  /** small line above the title, e.g. the page name */
  eyebrow?: string;
  /** the dialog title; "About <card title>" when absent */
  title?: string;
  sections: readonly HelpSection[];
}
