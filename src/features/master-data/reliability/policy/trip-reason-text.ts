import type { PickableCode } from '@/features/ux-kit/reason-code-picker/reason-code-options';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/** "TRIP-01 · Extruder trip", or "XTRP · Not in the code library" for a stored code the library does not know (Ask 51.7). */
export function tripReasonText(code: string, codes: readonly PickableCode[]): string {
  const known = codes.find((entry) => entry.code === code);
  return known ? codeNameLabel(known) : `${code} · Not in the code library`;
}
