import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNewCaseGuard } from './use-new-case-guard';

/**
 * Cancel of New investigation (page 20 ruling 3): back one step when the page was opened from inside the app (the list,
 * the event, the queue, a Pareto reason …), else `fallback` (the event page or the list). The unsaved-changes guard asks
 * first; once the user leaves it stands down for this entry, so stepping back does not ask a second time.
 *
 * @returns `leave()`, for the Cancel button
 */
export function useLeaveTarget(fallback: string, dirty: boolean): () => Promise<void> {
  const navigate = useNavigate();
  const { key } = useLocation();
  // the history entry the user chose to leave; the move happens once the guard has stood down
  const [leftFrom, setLeftFrom] = useState<string | null>(null);
  const leaving = leftFrom === key;
  const confirmLeave = useNewCaseGuard(dirty && !leaving);
  useEffect(() => {
    if (!leaving) return;
    if (key === 'default') navigate(fallback);
    else navigate(-1);
  }, [leaving, key, fallback, navigate]);
  return useCallback(async () => {
    if (await confirmLeave()) setLeftFrom(key);
  }, [confirmLeave, key]);
}
