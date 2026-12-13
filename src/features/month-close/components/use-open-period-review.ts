import { useNavigate } from 'react-router-dom';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';

/**
 * One destination per period (owner decision 2, 13 Dec 2026): a period row opens the period's Review & close page, under
 * its plan, or at `/periods/:periodId/review` without one.
 */
export function useOpenPeriodReview<T extends { planId?: string | null; periodId: string }>(): (row: T) => void {
  const navigate = useNavigate();
  return (row) => navigate(periodPath(row.planId, row.periodId, 'review'));
}
