import { useCallback } from 'react';
import { formatDate, formatDateTime, useCalendarPreference } from '@/lib/dates';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useEventHubEnv } from '../use-event-hub-env';

/**
 * Plain-text plant date-time (`2026-10-12 06:30`) in the tenant calendar, durations and numbers in the
 * plant's digits, for labels, chart text and table cells (re-created when a plant setting changes); the short forms
 * ("17 Oct 08:00", "17 Oct 08:00–09:00", "30 Oct") for reading screens (page 30 ruling 9; the form keeps `dateTime`).
 */
export function usePlantFormat() {
  const { timezone } = useEventHubEnv();
  const preference = useCalendarPreference();
  const numbers = useNumberFormat();
  const dateTime = useCallback((iso: string | null | undefined) => formatDateTime(iso, { timeZone: timezone, ...preference }), [timezone, preference]);
  const date = useCallback((iso: string | null | undefined) => formatDate(iso, { timeZone: timezone, ...preference }), [timezone, preference]);
  const duration = useCallback((seconds: number | string | null | undefined) => formatDuration(seconds, 'long', preference.digits), [preference.digits]);
  const { shortDay, shortDateTime, shortSpan } = useShortForms(timezone);
  return { dateTime, date, duration, timezone, digits: numbers.digits, decimal: numbers.decimal, number: numbers.number, numberText: numbers.text, shortDay, shortDateTime, shortSpan };
}
