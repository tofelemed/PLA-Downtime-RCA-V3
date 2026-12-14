import type { BrandingInput, BrandingView } from '@/api/v2/types/administration';

/** Text fields that may be saved empty on purpose (no subtitle, no initials): sent as "", never dropped. */
const CLEARABLE = new Set(['appSubtitle', 'logoInitials']);

/** The editable fields of the branding view. */
export function inputOf(view: BrandingView): BrandingInput {
  return Object.fromEntries(Object.entries(view).filter(([key]) => key !== 'isStored' && key !== 'updatedAt')) as BrandingInput;
}

/** The `PUT /branding` body: every stored field travels back (the colors unchanged), empty ones left out but the clearable. */
export const bodyOf = (draft: BrandingInput) =>
  Object.fromEntries(Object.entries(draft).filter(([key, value]) => value !== undefined && (value !== '' || CLEARABLE.has(key)))) as BrandingInput;

/** Tells the shell to read the branding again (logo, name, favicon and the runtime primary colour, design skill §13.4). */
export const announceBranding = () => window.dispatchEvent(new Event('brandingUpdated'));
