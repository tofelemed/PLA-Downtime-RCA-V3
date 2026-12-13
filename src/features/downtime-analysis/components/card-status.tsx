import type { ReactNode } from 'react';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { ReportMeta } from './report-card';

/**
 * The approval badge of a card read outside the page snapshot (Provisional / Approved), for the start of its slim head
 * (owner 13 Dec 2026: Provisional left, "?" and "!" right); the runs and coverage are not repeated beside it.
 */
export function cardStatus(response: AnalyticsResponse<{ calculationRunIds: string[] }> | undefined, approvedOnly: boolean): ReactNode {
  return response ? <ReportMeta response={response} approvedOnly={approvedOnly} withInfo={false} /> : undefined;
}
