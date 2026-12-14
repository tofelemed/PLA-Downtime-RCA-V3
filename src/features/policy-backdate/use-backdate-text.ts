import { useCallback } from 'react';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import type { BackdateDraft } from './backdate-model';

/** A draft's start in words for its Review step: "When approved", or "12 Oct 06:00 (commissioning): <reason>". */
export function useBackdateText(): (backdate: BackdateDraft) => string {
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  return useCallback(
    (backdate: BackdateDraft) => {
      if (backdate.effectiveFrom === null) return 'When approved';
      const reason = backdate.reason.trim();
      return `${shortDateTime(backdate.effectiveFrom)} (commissioning)${reason ? `: ${reason}` : ''}`;
    },
    [shortDateTime],
  );
}
