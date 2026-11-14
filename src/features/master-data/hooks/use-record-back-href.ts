import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { withReturnTo } from '@/features/ux-kit/page-layout';

/**
 * The address of a list row's record page that hands the list over as `?back=` (search, status and sort kept), so the
 * record page's Cancel returns to the list as it was left (page 54 ruling 12, `useRecordBack`).
 */
export function useRecordBackHref(base: string): (id: string) => string {
  const { pathname, search } = useLocation();
  return useCallback((id: string) => withReturnTo(`${base}/${id}`, `${pathname}${search}`), [base, pathname, search]);
}
