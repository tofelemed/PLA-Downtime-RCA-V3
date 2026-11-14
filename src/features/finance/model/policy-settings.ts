import { labelOf, QUALITY_DISPOSITION_LABELS } from '@/features/ux-kit/labels';

/** One stored setting in words. */
export interface PolicySetting {
  label: string;
  text: string;
}

/** An impact code as the page names it. */
export interface ImpactCodeName {
  id: string;
  code: string;
  name: string;
}

/** An older version that does not state a setting reads "Not stated" (the help says how valuation then decides). */
const NOT_STATED = 'Not stated';

/** The stored ratio as typed ("0.05 of the daily rates"), never converted here; words for an older version without it. */
function deviationText(value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') return NOT_STATED;
  return `An average rate may differ from the daily rates by at most ${value.trim()} (as a share)`;
}

/** "Q-SCR · Off-spec scrap: Scrap" per mapped impact code, "None" when no code is mapped. */
function dispositionsText(value: unknown, codes: readonly ImpactCodeName[]): string {
  if (!value || typeof value !== 'object') return 'None';
  const entries = Object.entries(value as Record<string, unknown>).filter(([, d]) => typeof d === 'string');
  if (entries.length === 0) return 'None';
  return entries
    .map(([id, disposition]) => {
      const code = codes.find((entry) => entry.id === id);
      return `${code ? `${code.code} · ${code.name}` : 'Unknown impact code'}: ${labelOf(QUALITY_DISPOSITION_LABELS, disposition as string)}`;
    })
    .join('; ');
}

function manualLinesText(value: unknown): string {
  if (typeof value !== 'boolean') return NOT_STATED;
  return value ? 'Get an hourly cost' : 'No hourly cost';
}

/**
 * The four settings an approver signs that the page did not show (owner D24, page 55 Ask 55.2), from the stored
 * `body`, in words: the average-rate limit, the impact codes valued as scrap, downgrade or rework, the treatment of a
 * quality loss without a mapped code, and whether manual downtime lines get an hourly cost. No rule is applied here.
 */
export function hiddenPolicySettings(body: Record<string, unknown>, codes: readonly ImpactCodeName[]): { rates: PolicySetting[]; economic: PolicySetting[] } {
  const fallback = typeof body.defaultQualityDisposition === 'string' ? labelOf(QUALITY_DISPOSITION_LABELS, body.defaultQualityDisposition) : NOT_STATED;
  return {
    rates: [{ label: 'Average-rate limit', text: deviationText(body.fxAverageMaxDeviation) }],
    economic: [
      { label: 'Quality impact codes', text: dispositionsText(body.qualityDispositions, codes) },
      { label: 'Quality loss without a mapped code', text: fallback },
      { label: 'Manual downtime lines', text: manualLinesText(body.manualLineHours) },
    ],
  };
}
