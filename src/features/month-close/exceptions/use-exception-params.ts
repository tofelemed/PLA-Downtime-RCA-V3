import type { ExceptionType } from '@/api/v2/types/reconciliation-exceptions';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { isExceptionType } from './exception-model';

export interface ExceptionParams {
  type: ExceptionType | null;
  unitId: string | null;
  set: (key: 'problem' | 'unit', value: string) => void;
}

/**
 * The Exceptions filters in the URL (`problem`, `unit`), so a shared link keeps them; unknown values read as "all".
 * Read by the band (its second line) and by the card (the request).
 */
export function useExceptionParams(): ExceptionParams {
  const [params, setParams] = useLatestSearchParams();
  const raw = params.get('problem') ?? '';
  const set = (key: 'problem' | 'unit', value: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (value) next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace: true });
  return { type: isExceptionType(raw) ? raw : null, unitId: params.get('unit') || null, set };
}
