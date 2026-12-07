import { useLossAccountingMode } from './use-loss-accounting-mode';

export interface ScopeDeclared {
  /** one unit: that unit is declared today; several or none: some unit of the plant is (the server's `anyDeclared`) */
  declared: boolean;
  isLoading: boolean;
}

/**
 * Whether a scope's page structure follows declared accounting (A31, F10): with exactly one unit its own mode, else the
 * server's `anyDeclared`. Never a mode label: a label is shown per unit only.
 */
export function useScopeDeclared(unitIds: readonly string[]): ScopeDeclared {
  const unitId = unitIds.length === 1 ? unitIds[0] : undefined;
  const mode = useLossAccountingMode(unitId);
  return { declared: unitId ? mode.isDeclared : mode.anyDeclared, isLoading: mode.isLoading };
}
