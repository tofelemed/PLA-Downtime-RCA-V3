import type { CreateSiteInput } from '@/api/v2/types/sites';

/**
 * What the site dialog edits: the name only. No time zone (every site uses the plant's, Task 1.4) and no day
 * start (the calendar version in force owns it, Task 1.5).
 */
export interface SiteDraft {
  name: string;
}

export type SiteErrors = Partial<Record<keyof SiteDraft, string>>;

/** Name required. */
export function validateSite(draft: SiteDraft): SiteErrors {
  return draft.name.trim() ? {} : { name: 'Enter a name.' };
}

/** `POST /v2/sites` body: exactly the name (never a time zone or a day start). */
export function siteCreateOf(draft: SiteDraft): CreateSiteInput {
  return { name: draft.name.trim() };
}
