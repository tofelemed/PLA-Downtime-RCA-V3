/**
 * Sites of the acting plant (`GET /v2/sites`, backend `src/v2/sites`, Setup UX fixes Phase 1). Hand-written
 * like the other v2 views: the OpenAPI snapshot does not describe response bodies.
 */
export interface SiteV2View {
  id: string;
  name: string;
  /** IANA time zone: the plant's */
  timezone: string;
  /** start of today's production day, HH:MM, from the calendar version in force; null before the plant has a published calendar */
  operationalDayStart: string | null;
  isDefault: boolean;
  /** units placed on this site */
  unitCount: number;
}

/** `POST /v2/sites`: exactly these fields (the server refuses any other; a site has no day start of its own). */
export interface CreateSiteInput {
  name: string;
  timezone?: string;
}

/** `PATCH /v2/sites/:id`: a rename. */
export interface RenameSiteInput {
  name: string;
}

/** A site as the shell reads it (`GET /v2/sites` in the session bootstrap and the sites query). */
export interface SiteView {
  id: string;
  name: string;
  timezone: string;
  timezoneFallback: boolean;
  operationalDayStart: string;
  isDefault: boolean;
}
