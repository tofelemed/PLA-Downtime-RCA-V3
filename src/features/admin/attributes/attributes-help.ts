import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Admin panel';

/** A shared definition's one "!" (page 62 ruling 14): only a super administrator changes it. */
export const SHARED_NOTE = 'This attribute is shared with other plants; only a super administrator can change it.';

/** Why Edit and Delete are closed for a reader who only reads custom attributes. */
export const READ_ONLY_NOTE = 'Your roles in this plant read custom attributes; master-data administrators change them.';

/** The list card's "?": the hard rules only (owner 14 Dec 2026: "?" for formulas and hard rules). */
export function attributesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About custom attributes',
    sections: [
      { heading: 'Shared attributes', text: 'An attribute that applies to the organization or all plants changes only by a super administrator.' },
      { heading: 'Hidden', text: 'A hidden attribute keeps its values; it is not shown in the Master data forms.' },
    ],
  };
}
