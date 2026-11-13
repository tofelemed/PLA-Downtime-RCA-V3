import type { KnowledgeQualityPart } from '@/api/v2/types/rca-knowledge';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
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

const FACTOR_COLUMNS: DataTableColumn<KnowledgeQualityPart>[] = [
  { id: 'factor', header: 'Factor', cell: (part) => QUALITY_FACTOR_LABELS[part.factor] ?? part.factor },
  { id: 'points', header: 'Points', cell: (part) => `${part.points} / ${part.max}`, align: 'right', nowrap: true },
];

/** The score's factors, always open (page 25 ruling 10): points per factor out of its maximum, as the record carries them. */
export function QualityBreakdown({ parts }: { parts: KnowledgeQualityPart[] }) {
  return (
    <div data-testid="quality-breakdown">
      <DataTable caption="Record quality by factor" columns={FACTOR_COLUMNS} rows={parts} getRowKey={(part) => part.factor} pager="none" density="compact" />
    </div>
  );
}
