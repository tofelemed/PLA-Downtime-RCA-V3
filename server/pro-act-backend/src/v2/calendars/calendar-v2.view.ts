import { CalendarPreview } from '../../calendar/calendar-preview.service';
import { PublishResult } from '../../calendar/calendar-publish.service';
import { UnitMaterialization } from '../../calendar/calendar-materializer.service';
import { CalendarVersion } from '../../calendar/entities/calendar-version.entity';
import { ShiftInstance } from '../../calendar/entities/shift-instance.entity';
import { InstanceDiff } from '../../calendar/instance-diff';
import {
  CalendarWarning,
  GeneratedShift,
  Holiday,
  ScheduleExclusion,
  ShiftTemplate,
  WorkingInterval,
} from '../../domain/calendar/calendar.types';
import { scheduledSeconds } from '../../domain/calendar/schedule-metrics';
import { normalizeTime } from '../../domain/calendar/wall-clock';
import { publishedAgainReason } from './calendar-published-with';

export interface CalendarVersionV2View {
  id: string;
  siteId: string;
  unitId: string | null;
  version: number;
  state: string;
  timezone: string;
  operationalDayStart: string;
  shiftTemplates: ShiftTemplate[];
  workingIntervals: WorkingInterval[];
  holidays: Holiday[];
  exclusions: ScheduleExclusion[];
  effectiveFrom: string;
  effectiveTo: string | null;
  publishedBy: string | null;
  publishedAt: string | null;
  republishReason: string | null;
  /** who drafted the version (pages 43–63 X-4); null for system or legacy rows */
  createdBy: string | null;
  /**
   * the version that governs its calendar today (X-4, page 52 Ask 52.1): the highest published version whose
   * production days contain the site's production day today; false for drafts and every other version
   */
  inForce: boolean;
  /**
   * P4 follow-up 4: a published version that resolution never picks again — a higher published version of its
   * calendar governs all its days (`supersededIds`); false for drafts and every version still governing some day
   */
  superseded: boolean;
  /**
   * owner D27 (UI review 52.2): the loss accounting policy version whose day-grain approval published this daily
   * calendar; null for every version a person published
   */
  publishedWithPolicyVersion: number | null;
  /**
   * owner D27 (UI review 52.2): the reason given when the version was published again; null when none was given. Unlike
   * `republishReason` it never carries the daily calendar's stored marker
   */
  publishedAgainReason: string | null;
  rowVersion: number;
  createdAt: string;
  updatedAt: string;
}

/** The units of a site that run on their own calendar today (page 52 Ask 52.2). */
export interface OwnCalendarUnitsV2View {
  siteId: string;
  /** the plant's production day today, the day the answer is for; null before it has a published site calendar */
  asOfDate: string | null;
  unitIds: string[];
}

/** A shift instance (stored or previewed): UTC bounds, offsets in minutes east of UTC, local labels. */
export interface ShiftInstanceV2View {
  id: string | null;
  unitId: string | null;
  calendarVersionId: string | null;
  localDate: string;
  shiftName: string;
  utcStart: string;
  utcEnd: string;
  durationSeconds: number;
  utcOffsetStart: number;
  utcOffsetEnd: number;
  localStart: string;
  localEnd: string;
  isExcluded: boolean;
  exclusionKind: string | null;
  exclusionReason: string | null;
  crewId: string | null;
}

export interface CalendarPublishV2View {
  version: CalendarVersionV2View;
  materialization: UnitMaterialization[];
}

export interface CalendarPreviewV2View {
  unitId: string;
  siteId: string;
  timezone: string;
  candidateVersionId: string | null;
  /** non-excluded seconds of the candidate over the whole range */
  scheduledSeconds: number;
  instances: ShiftInstanceV2View[];
  warnings: CalendarWarning[];
  diff: {
    added: ShiftInstanceV2View[];
    removed: ShiftInstanceV2View[];
    changed: Array<{
      utcStart: string;
      current: ShiftInstanceV2View;
      candidate: ShiftInstanceV2View;
    }>;
    unchangedCount: number;
  };
}

export function toCalendarVersionView(
  version: CalendarVersion,
  inForce = false,
  publishedWithPolicyVersion: number | null = null,
  superseded = false,
): CalendarVersionV2View {
  return {
    id: version.id,
    siteId: version.siteId,
    unitId: version.unitId,
    version: version.version,
    state: version.state,
    timezone: version.timezone,
    operationalDayStart: normalizeTime(version.operationalDayStart),
    shiftTemplates: version.shiftTemplates,
    workingIntervals: version.workingIntervals,
    holidays: version.holidays,
    exclusions: version.exclusions,
    effectiveFrom: version.effectiveFrom,
    effectiveTo: version.effectiveTo,
    publishedBy: version.publishedBy,
    publishedAt: version.publishedAt ? version.publishedAt.toISOString() : null,
    republishReason: version.republishReason,
    createdBy: version.createdBy ?? null,
    inForce,
    superseded,
    publishedWithPolicyVersion,
    publishedAgainReason: publishedAgainReason(version.republishReason),
    rowVersion: version.rowVersion,
    createdAt: version.createdAt.toISOString(),
    updatedAt: version.updatedAt.toISOString(),
  };
}

export function toShiftInstanceView(
  shift: GeneratedShift & {
    id?: string;
    unitId?: string;
    calendarVersionId?: string | null;
  },
): ShiftInstanceV2View {
  const start = new Date(shift.utcStart);
  const end = new Date(shift.utcEnd);
  return {
    id: shift.id ?? null,
    unitId: shift.unitId ?? null,
    calendarVersionId: shift.calendarVersionId ?? null,
    localDate: shift.localDate,
    shiftName: shift.shiftName,
    utcStart: start.toISOString(),
    utcEnd: end.toISOString(),
    durationSeconds: (end.getTime() - start.getTime()) / 1000,
    utcOffsetStart: shift.utcOffsetStart,
    utcOffsetEnd: shift.utcOffsetEnd,
    localStart: shift.localStart,
    localEnd: shift.localEnd,
    isExcluded: shift.isExcluded,
    exclusionKind: shift.exclusionKind,
    exclusionReason: shift.exclusionReason,
    crewId: shift.crewId,
  };
}

export function toStoredInstanceView(
  instance: ShiftInstance,
): ShiftInstanceV2View {
  return toShiftInstanceView(instance);
}

export function toPublishView(
  result: PublishResult,
  inForce = false,
): CalendarPublishV2View {
  return {
    version: toCalendarVersionView(result.version, inForce),
    materialization: result.materialization,
  };
}

export function toPreviewView(preview: CalendarPreview): CalendarPreviewV2View {
  const instances = preview.instances;
  const span = instances.length
    ? {
        start: instances[0].utcStart,
        end: instances[instances.length - 1].utcEnd,
      }
    : null;
  return {
    unitId: preview.unitId,
    siteId: preview.siteId,
    timezone: preview.timezone,
    candidateVersionId: preview.candidateVersionId,
    scheduledSeconds: span ? scheduledSeconds(instances, span) : 0,
    instances: instances.map(toShiftInstanceView),
    warnings: preview.warnings,
    diff: toDiffView(preview.diff),
  };
}

function toDiffView(diff: InstanceDiff): CalendarPreviewV2View['diff'] {
  return {
    added: diff.added.map(toShiftInstanceView),
    removed: diff.removed.map(toShiftInstanceView),
    changed: diff.changed.map((change) => ({
      utcStart: change.utcStart,
      current: toShiftInstanceView(change.current),
      candidate: toShiftInstanceView(change.candidate),
    })),
    unchangedCount: diff.unchangedCount,
  };
}
