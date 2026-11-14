import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';

export interface DeclaredCapacity {
  /** the plant declares its losses: no capacity figure is computed, so none is asked or shown (owner D22, page 40 Ask 1) */
  declared: boolean;
  /** the accounting mode is not known yet: capacity cards wait instead of asking */
  loading: boolean;
}

/** The plant's accounting mode as Reports reads it (plant-wide, as page 5): whether capacity figures exist. */
export function useDeclaredCapacity(): DeclaredCapacity {
  const mode = useLossAccountingMode();
  return { declared: mode.isDeclared, loading: mode.isLoading };
}
