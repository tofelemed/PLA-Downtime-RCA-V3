import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { FRAME_RULE } from './branding-fields';

/** The Logo frame card's "?": its one hard rule (owner 14 Dec 2026: "?" for formulas and hard rules only). */
export function frameHelp(): CardHelpContent {
  return {
    eyebrow: 'Branding',
    title: 'About the logo frame',
    sections: [{ heading: 'Header', text: FRAME_RULE }],
  };
}
