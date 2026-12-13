import type { CodeView } from '@/api/v2/types/codes-admin';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { codeRepeatsName } from '@/features/ux-kit/format/code-name';
import { originLabel } from './breakdown-label';

/** A reason row's name and its code, apart (owner 13 Dec 2026: one value per cell, the name alone in the name column). */
export interface ReasonParts {
  name: string;
  /** the library code; null for "Not coded", a derived starvation row, a code the name repeats or one the library lacks */
  code: string | null;
}

/**
 * The parts of a reason ranking row: a derived starvation row by its origin unit, a null key "Not coded", a library code
 * as its name (marked "(retired)") and its code, else the server label as the name.
 */
export function reasonParts(group: Pick<DowntimeGroupView, 'key' | 'label' | 'origin'>, codes: readonly CodeView[]): ReasonParts {
  if (group.origin) return { name: originLabel(group.origin), code: null };
  if (group.key === null) return { name: 'Not coded', code: null };
  const code = codes.find((entry) => entry.id === group.key);
  if (!code) return { name: group.label ?? 'Unknown reason', code: null };
  return { name: `${code.name}${code.active ? '' : ' (retired)'}`, code: codeRepeatsName(code) ? null : code.code };
}
