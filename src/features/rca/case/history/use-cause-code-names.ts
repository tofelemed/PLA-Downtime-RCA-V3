import { useCallback } from 'react';
import type { RcaCauseView } from '@/features/master-data/api/master-data-types';
import { RCA_CAUSES } from '@/features/master-data/api/record-resource';
import { useRecordLookup } from '@/features/master-data/api/use-record-queries';

/** The name of a cause-library code by id (active and retired codes), for the history (QA L8); no code (owner P03 D13). */
export function useCauseCodeNames(enabled = true): (id: string) => string | null {
  const codes = useRecordLookup<RcaCauseView>(RCA_CAUSES, { sort: 'code' }, enabled);
  const { items } = codes;
  return useCallback(
    (id: string) => {
      const code = items.find((item) => item.id === id);
      return code ? code.name : null;
    },
    [items],
  );
}
