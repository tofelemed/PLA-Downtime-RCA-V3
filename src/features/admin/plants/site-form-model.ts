import type { CreateSiteInput } from '@/api/v2/types/sites';

/** What the site dialog edits. No time zone: every site uses the plant's (Task 1.4, T13). */
export interface SiteDraft {
  name: string;
  operationalDayStart: string;
}

export type SiteErrors = Partial<Record<keyof SiteDraft, string>>;

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Name required; day start optional (blank = the plant's), as HH:MM. */
export function validateSite(draft: SiteDraft): SiteErrors {
  const errors: SiteErrors = {};
  if (!draft.name.trim()) errors.name = 'Enter a name.';
  if (draft.operationalDayStart.trim() && !HH_MM.test(draft.operationalDayStart.trim())) errors.operationalDayStart = 'Use HH:MM, e.g. 06:00.';
  return errors;
}

/** `POST /v2/sites` body: exactly the fields given (a blank day start left out, never a time zone). */
export function siteCreateOf(draft: SiteDraft): CreateSiteInput {
  const operationalDayStart = draft.operationalDayStart.trim();
  return { name: draft.name.trim(), ...(operationalDayStart ? { operationalDayStart } : {}) };
}
