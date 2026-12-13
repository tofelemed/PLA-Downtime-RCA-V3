import { useReturnTo } from '@/features/ux-kit/page-layout';

const LIST_PREFIXES = ['/planning'] as const;

/** The plans list the plan page leads back to: the list that opened it (its filters kept), else `/planning`. */
export function usePlansListHref(): string {
  return useReturnTo('/planning', LIST_PREFIXES);
}
