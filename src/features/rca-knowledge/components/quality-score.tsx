import type { KnowledgeQualityPart } from '@/api/v2/types/rca-knowledge';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { QUALITY_FACTOR_LABELS } from '../model/knowledge-filters';

const QUALITY_TITLE = 'How complete the investigation record is, 0–100';

/**
 * The record quality score (0–100) as one neutral badge (page 24 ruling 9): a completeness score is a classification,
 * never a trust signal, so no colour by threshold. QA L11: "Record quality 80 / 100", never a bare "Quality 80". Used
 * where the score stands alone (similar past investigations).
 */
export function QualityBadge({ score }: { score: number }) {
  return (
    <StatusBadge tone="neutral" title={QUALITY_TITLE} data-testid="quality-score" className="tabular-nums">
      Record quality {score} / 100
    </StatusBadge>
  );
}

/** The score as plain tabular text ("90 / 100") under a "Record quality" heading: no tone, no badge (ruling 9). */
export function QualityScore({ score }: { score: number }) {
  return (
    <span className="whitespace-nowrap tabular-nums" title={QUALITY_TITLE} data-testid="quality-score">
      {score} / 100
    </span>
  );
}

/** The score's factors: points per factor out of its maximum, as the record carries them. */
export function QualityBreakdown({ parts }: { parts: KnowledgeQualityPart[] }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm" data-testid="quality-breakdown">
      {parts.map((part) => (
        <div key={part.factor} className="contents">
          <dt className="text-muted-foreground">{QUALITY_FACTOR_LABELS[part.factor] ?? part.factor}</dt>
          <dd className="text-right tabular-nums">
            {part.points} / {part.max}
          </dd>
        </div>
      ))}
    </dl>
  );
}
