import type { ReactNode } from 'react';
import { KpiInfo } from '@/features/pla-analytics/dashboard/kpi-info';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';

export interface FigureStatusProps {
  /** the report's `isProvisional` of the figures */
  provisional: boolean;
  /** the band shows approved figures only: an approved set needs no badge (the band already says it) */
  approvedOnly?: boolean;
  /** runs, coverage and as-of behind an ⓘ, for cards not yet on card help; cards with a help button pass none */
  info?: ReactNode;
  testId: string;
  /** extra data attributes of the wrapper (e.g. the run ids) */
  data?: Readonly<Record<`data-${string}`, string | number>>;
}

/**
 * The one approval status of a set of figures (page 13 ruling 8; owner rule: draft and approved figures never mix
 * without a label), as a status badge with tone, glyph and word: "Provisional" (warning) while any period is a draft,
 * "Approved" (success) when drafts are included and none is left; nothing under "Approved only".
 */
export function FigureStatus({ provisional, approvedOnly = false, info, testId, data }: FigureStatusProps) {
  if (approvedOnly && !provisional) return null;
  const text = provisional ? 'Provisional' : 'Approved';
  return (
    <span className="inline-flex items-center gap-1.5" data-testid={testId} {...data}>
      <StatusBadge tone={provisional ? 'warning' : 'success'} icon={provisional ? StatusIcon.pending : StatusIcon.success} data-testid="figure-status">
        {text}
      </StatusBadge>
      {info && <KpiInfo label={`${text} figures`} text={info} />}
    </span>
  );
}
