import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';

/** True when the one unit chosen in the filters is declared today, else when some unit of the plant is (F10, 4.10b). */
export function useDeclaredScope(unitIds: readonly string[]): boolean {
  return useScopeDeclared(unitIds).declared;
}
