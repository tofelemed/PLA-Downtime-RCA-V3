import { useCallback } from 'react';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';

/** A unit's live state as the server reports it (7.8 go-live gate). */
export interface UnitLiveState {
  liveFrom?: string | null;
  liveBasis?: 'gate' | 'migration' | null;
}

export const LIVE_BEFORE_GATE = 'Live before the go-live gate (checks not run)';

/** "Live since 17 Oct 06:00" / "Live before the go-live gate (checks not run)" / "Not live". */
export function liveStateText(unit: UnitLiveState, format: (iso: string) => string): string {
  if (!unit.liveFrom) return 'Not live';
  if (unit.liveBasis === 'migration') return LIVE_BEFORE_GATE;
  return `Live since ${format(unit.liveFrom)}`;
}

/** `liveStateText` with the plant's short date-time form. */
export function useUnitLiveText(): (unit: UnitLiveState) => string {
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  return useCallback((unit: UnitLiveState) => liveStateText(unit, shortDateTime), [shortDateTime]);
}
