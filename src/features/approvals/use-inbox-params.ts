import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { isApprovalKind } from './approval-kinds';

export interface InboxParams {
  /** the chosen workflow, '' for all (an unknown `?kind=` reads as all) */
  kind: string;
  setKind: (kind: string) => void;
}

/**
 * The inbox's workflow in the address (`?kind=`), so a reload, a shared link and the approval page's way back keep it.
 * A change replaces the history entry. The list is always what the reader may decide (owner P01, 13 Dec 2026): an old
 * `?decidable=0` link is read as if it were not there.
 */
export function useInboxParams(): InboxParams {
  const [params, setParams] = useLatestSearchParams();
  const raw = params.get('kind') ?? '';
  return {
    kind: isApprovalKind(raw) ? raw : '',
    setKind: (next) =>
      setParams((current) => {
        const updated = new URLSearchParams(current);
        if (next) updated.set('kind', next);
        else updated.delete('kind');
        return updated;
      }, { replace: true }),
  };
}
