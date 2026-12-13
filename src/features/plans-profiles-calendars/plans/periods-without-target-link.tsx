import { Link } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';

/** 422 code: a scheduled period has no target because no planning rate covers it (S2, owner 10 Dec 2026). */
export const PERIODS_WITHOUT_TARGET = 'PERIODS_WITHOUT_TARGET';

/**
 * Under an approval refused with PERIODS_WITHOUT_TARGET: the way out, Profiles & rates, where the missing planning
 * rate is added (the periods are generated again after it). Nothing for any other refusal.
 */
export function PeriodsWithoutTargetLink({ error, unitId }: { error: unknown; unitId: string }) {
  if (!(error instanceof V2ApiError) || error.code !== PERIODS_WITHOUT_TARGET) return null;
  return (
    <Link to={`/setup/profiles?unitId=${encodeURIComponent(unitId)}`} className="text-sm underline" data-testid="periods-without-target-link">
      Open Profiles &amp; rates
    </Link>
  );
}
