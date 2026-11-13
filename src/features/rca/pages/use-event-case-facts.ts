import { useMemo } from 'react';
import type { EventEvidencePackageView } from '@/api/v2/types/rca';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { useAssetNames, useUnitNames } from '@/features/ux-kit/labels';
import { type DigitSystem, formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import type { EventCaseFacts } from '../model/event-case-prefill';
import { linkedEventKind } from '../model/rca-labels';
import { useRcaFormat } from '../use-rca-format';

const durationText = (seconds: number | null | undefined, digits: DigitSystem) =>
  seconds === null || seconds === undefined ? null : formatDuration(seconds, 'long', digits);

/** Stored dates keep the year (ruling 9): "17 Oct 2026 08:00" in plant time and the plant calendar. */
function useStoredDateTime() {
  const { timezone } = useRcaFormat();
  const preference = useCalendarPreference();
  return useMemo(() => (iso: string) => formatShortDateTime(iso, { timeZone: timezone, ...preference }, true), [timezone, preference]);
}

/**
 * The investigated event as display text (kind, unit and asset names, the on-screen span, the stored start and end,
 * duration and reason), from the evidence package the page already loads; null until the package and names are loaded.
 */
export function useEventCaseFacts(evidence: EventEvidencePackageView | undefined): EventCaseFacts | null {
  const units = useUnitNames();
  const assets = useAssetNames();
  const { shortDateTime, shortSpan } = useRcaFormat();
  const stored = useStoredDateTime();
  const { digits } = useCalendarPreference();
  return useMemo(() => {
    if (!evidence || units.isLoading || assets.isLoading) return null;
    const { event, causeCodes } = evidence;
    return {
      kind: linkedEventKind(event.physicalType),
      unitName: units.nameOf(event.unitId),
      assetName: event.assetId ? assets.nameOf(event.assetId) : null,
      reasonName: causeCodes.reasonCode?.name?.trim() || null,
      span: event.end ? shortSpan(event.start, event.end) : `${shortDateTime(event.start)} – ongoing`,
      storedStart: stored(event.start),
      storedEnd: event.end ? stored(event.end) : null,
      duration: durationText(event.durationSeconds, digits),
    };
  }, [evidence, units, assets, shortDateTime, shortSpan, stored, digits]);
}
