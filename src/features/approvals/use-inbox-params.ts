import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { isApprovalKind } from './approval-kinds';

export interface InboxParams {
  /** the chosen workflow, '' for all (an unknown `?kind=` reads as all) */
  kind: string;
  setKind: (kind: string) => void;
  /** "Only what I can decide": on unless the address says `?decidable=0` (Ask 41.1, owner D22) */
  decidable: boolean;
  setDecidable: (on: boolean) => void;
}

/**
 * The inbox scope in the address (page 41 ruling 4), so a reload, a shared link and the approval page's way back keep
 * it: `?kind=` as before, and `?decidable=0` when the switch is off. A change replaces the history entry.
 */
export function useInboxParams(): InboxParams {
  const [params, setParams] = useLatestSearchParams();
  const raw = params.get('kind') ?? '';
  const write = (key: string, value: string | null) =>
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (value) updated.set(key, value);
      else updated.delete(key);
      return updated;
    }, { replace: true });
  return {
    kind: isApprovalKind(raw) ? raw : '',
    setKind: (next) => write('kind', next || null),
    decidable: params.get('decidable') !== '0',
    setDecidable: (on) => write('decidable', on ? null : '0'),
  };
}
