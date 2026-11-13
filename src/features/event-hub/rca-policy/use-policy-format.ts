import { useMemo, useState } from 'react';
import { useCalendarPreference } from '@/lib/dates';
import { listDateTime } from '../model/list-date';
import { usePlantFormat } from '../hooks/use-plant-format';
import type { PolicyFormat } from './rca-policy-text';

export interface PolicyDisplay extends PolicyFormat {
  /** "18 Oct 19:48" on the plant clock, the year only outside the current plant year (ruling 16) */
  at: (iso: string | null | undefined) => string;
}

/** The plant's durations, digits and short date-times for the policy cards; "now" is read once per mount. */
export function usePolicyFormat(): PolicyDisplay {
  const { timezone, duration, digits } = usePlantFormat();
  const preference = useCalendarPreference();
  const [now] = useState(() => new Date().toISOString());
  return useMemo(() => ({ duration, digits, at: listDateTime({}, { timeZone: timezone, ...preference }, now) }), [duration, digits, timezone, preference, now]);
}
