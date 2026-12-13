import { labelOf, QUALITY_DISPOSITION_LABELS } from '@/features/ux-kit/labels';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/** One stored setting in words. */
export interface PolicySetting {
  label: string;
  text: string;
}

/** A cost code as the page names it. */
export interface ImpactCodeName {
  id: string;
  code: string;
  name: string;
}

/** An older version that does not state a setting reads "Not stated" (the help says how valuation then decides). */
const NOT_STATED = 'Not stated';

/** "Q-SCR · Off-spec scrap: Scrap" per mapped cost code, "None" when no code is mapped. */
function dispositionsText(value: unknown, codes: readonly ImpactCodeName[]): string {
  if (!value || typeof value !== 'object') return 'None';
  const entries = Object.entries(value as Record<string, unknown>).filter(([, d]) => typeof d === 'string');
  if (entries.length === 0) return 'None';
  return entries
    .map(([id, disposition]) => {
      const code = codes.find((entry) => entry.id === id);
      return `${code ? codeNameLabel(code) : 'Unknown cost code'}: ${labelOf(QUALITY_DISPOSITION_LABELS, disposition as string)}`;
    })
    .join('; ');
}

function manualLinesText(value: unknown): string {
  if (typeof value !== 'boolean') return NOT_STATED;
  return value ? 'Get an hourly cost' : 'No hourly cost';
}

/**
 * The economic-view settings an approver signs that the page did not show (owner D24, page 55 Ask 55.2), from the
 * stored `body`, in words: the cost codes valued as scrap, downgrade or rework, the treatment of a quality loss
 * without a mapped code, and whether manual downtime lines get an hourly cost. No rule is applied here. (The
 * average-rate limit left with the FX settings: USD only, owner decision 9.)
 */
export function hiddenPolicySettings(body: Record<string, unknown>, codes: readonly ImpactCodeName[]): { economic: PolicySetting[] } {
  const fallback = typeof body.defaultQualityDisposition === 'string' ? labelOf(QUALITY_DISPOSITION_LABELS, body.defaultQualityDisposition) : NOT_STATED;
  return {
    economic: [
      { label: 'Quality cost codes', text: dispositionsText(body.qualityDispositions, codes) },
      { label: 'Quality loss without a mapped code', text: fallback },
      { label: 'Manual downtime lines', text: manualLinesText(body.manualLineHours) },
    ],
  };
}
