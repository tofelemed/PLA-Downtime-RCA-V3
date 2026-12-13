import { useSites } from '@/api/v2/queries/reference-data';
import { siteWordsOf, type SiteWords } from './site-words';

/**
 * Whether the selected plant shows its sites (owner decision 11 Dec 2026): only with two or more. With one site, or
 * none, the Site level is hidden everywhere; so it is while the list loads or after it failed.
 */
export function useShowsSites(): boolean {
  const sites = useSites();
  return sites.isSuccess && (sites.data?.items?.length ?? 0) > 1;
}

export interface SitesStatus {
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
}

/** Whether the plant's sites are known, for a list that is read by site: it waits for them, or shows their error. */
export function useSitesStatus(): SitesStatus {
  const { data, isError, error, refetch } = useSites();
  const unknown = data === undefined;
  return { isLoading: unknown && !isError, isError: unknown && isError, error, onRetry: () => void refetch() };
}

/** Texts that name the site, worded for the selected plant. */
export function useSiteWords(): SiteWords {
  return siteWordsOf(useShowsSites());
}
