import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The branding card's meaning, word for word as its ⓘ said it (page 62 ruling 4). */
export const BRANDING_INFO =
  'Name, logo and browser icon shown in every plant. Initials show when there is no logo (up to 4 letters; empty = the first letters of the name). The header shows the logo frame at most 48 px. Colours come from the Traverse design system.';

export function brandingHelp(): CardHelpContent {
  return {
    eyebrow: 'Admin panel',
    title: 'About branding',
    sections: [
      { heading: 'What it sets', text: BRANDING_INFO },
      { heading: 'Who can change it', text: 'Super administrators; the branding applies to every plant.' },
      { heading: 'Reset to defaults', text: 'The default name, logo and colours come back for every user.' },
    ],
  };
}
