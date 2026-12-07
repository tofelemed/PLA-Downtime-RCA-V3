import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';

export interface DeclaredCapacity {
  /** the plant declares its losses: no capacity figure is computed, so none is asked or shown (owner D22, page 40 Ask 1) */
  declared: boolean;
  /** the accounting mode is not known yet: capacity cards wait instead of asking */
  loading: boolean;
}

/**
 * The plant's accounting mode as Reports reads it (plant-wide, as page 5): whether capacity figures exist. No unit is
 * chosen, so it is the server's `anyDeclared` (A31, F10): one declared unit is enough to leave capacity out.
 */
export function useDeclaredCapacity(): DeclaredCapacity {
  const mode = useLossAccountingMode();
  return { declared: mode.anyDeclared, loading: mode.isLoading };
}
