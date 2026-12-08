import { plantLocalToUtc, utcToPlantLocal } from '@/lib/dates';
import type { CalendarCreateBody, CalendarPatchBody } from '@/api/v2/queries/calendars';
import type { CalendarDefinition, CalendarVersionView, ExclusionKind, Holiday, ShiftTemplate } from '@/api/v2/types/calendars';
import { DAYS_REQUIRED } from './calendar-days';
import type { FieldErrors } from './profile-form';

/**
 * Calendar editor model (plan 3.4 step 2, CAL01): what the user types — local times `HH:mm`, operational
 * dates, exclusions on the calendar's own clock — and the API body. Generation, DST handling and every
 * schedule rule stay on the server (preview); the browser checks only the request shape, with the API's
 * field paths (`shiftTemplates.0.startLocal`) so 422 field errors land on the same inputs.
 */
export interface TemplateRow {
  name: string;
  startLocal: string;
  endLocal: string;
  /** ISO weekdays as text, e.g. "1,2,3,4,5"; empty = every day; "-" = "Every day" off with no day chosen */
  days: string;
}

export interface ExclusionRow {
  /** `YYYY-MM-DDTHH:mm` on the calendar's clock */
  from: string;
  to: string;
  reason: string;
  kind: ExclusionKind;
}

export interface CalendarDraft {
  /** the plant zone the exclusions are entered in; never sent (a version stores none, P8 8.2c) */
  timezone: string;
  operationalDayStart: string;
  effectiveFrom: string;
  effectiveTo: string;
  templates: TemplateRow[];
  holidays: Holiday[];
  exclusions: ExclusionRow[];
}

const LOCAL_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAYS = /^\s*[1-7](\s*,\s*[1-7])*\s*$/;

/** The D03 shape's first shift start when the plant has no day start configured. */
const D03_FIRST_START = '06:00';
const SHIFT_HOURS = 8;
const SHIFT_NAMES = ['A', 'B', 'C'] as const;

/** `HH:mm` `hours` after `time`, on a 24-hour clock (`22:00` + 8 h → `06:00`). */
function laterLocal(time: string, hours: number): string {
  const [h, m] = time.split(':').map(Number);
  return `${String((h + hours) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** The D03 three 8-hour shifts, the first starting at the production day start (06/14/22 at 06:00, 07/15/23 at 07:00). */
function d03Templates(dayStart: string | null): TemplateRow[] {
  const first = dayStart && LOCAL_TIME.test(dayStart) ? dayStart : D03_FIRST_START;
  return SHIFT_NAMES.map((name, i) => ({
    name,
    startLocal: laterLocal(first, i * SHIFT_HOURS),
    endLocal: laterLocal(first, (i + 1) * SHIFT_HOURS),
    days: '',
  }));
}

/**
 * Defaults offered for a new calendar: the plant zone, the plant clock's day start (empty — not configured — when the
 * plant has no calendar in force, never a guessed time; the field is required) and the D03 three 8-hour shifts moved
 * by that day start (carried ruling, Task 1.8b), the 06:00 shape while none is configured.
 */
export function newCalendarDraft(timezone: string, dayStart: string | null): CalendarDraft {
  return {
    timezone,
    operationalDayStart: dayStart ?? '',
    effectiveFrom: '',
    effectiveTo: '',
    templates: d03Templates(dayStart),
    holidays: [],
    exclusions: [],
  };
}

export function draftOf(version: CalendarVersionView): CalendarDraft {
  return {
    timezone: version.timezone,
    operationalDayStart: version.operationalDayStart,
    effectiveFrom: version.effectiveFrom,
    effectiveTo: version.effectiveTo ?? '',
    templates: version.shiftTemplates.map((t) => ({ name: t.name, startLocal: t.startLocal, endLocal: t.endLocal, days: (t.daysOfWeek ?? []).join(',') })),
    holidays: version.holidays.map((h) => ({ ...h })),
    exclusions: version.exclusions.map((e) => ({ from: utcToPlantLocal(e.from, version.timezone), to: utcToPlantLocal(e.to, version.timezone), reason: e.reason, kind: e.kind })),
  };
}

function templateErrors(templates: readonly TemplateRow[]): FieldErrors {
  const errors: FieldErrors = {};
  if (templates.length === 0) errors.shiftTemplates = 'Add at least one shift';
  templates.forEach((t, i) => {
    if (!t.name.trim()) errors[`shiftTemplates.${i}.name`] = 'Enter a name';
    if (!LOCAL_TIME.test(t.startLocal)) errors[`shiftTemplates.${i}.startLocal`] = 'Use a time like 06:00';
    if (!LOCAL_TIME.test(t.endLocal)) errors[`shiftTemplates.${i}.endLocal`] = 'Use a time like 06:00';
    if (t.days && !DAYS.test(t.days)) errors[`shiftTemplates.${i}.daysOfWeek`] = DAYS_REQUIRED;
  });
  return errors;
}

function listErrors(draft: CalendarDraft): FieldErrors {
  const errors: FieldErrors = {};
  draft.holidays.forEach((h, i) => {
    if (!LOCAL_DATE.test(h.date)) errors[`holidays.${i}.date`] = 'Enter a date';
    if (h.treatment === 'reduced' && (!h.workingIntervals?.length || h.workingIntervals.some((w) => !LOCAL_TIME.test(w.startLocal) || !LOCAL_TIME.test(w.endLocal)))) errors[`holidays.${i}.workingIntervals`] = 'Enter at least one working window with valid local start and end times';
    if (!h.name.trim()) errors[`holidays.${i}.name`] = 'Enter a name';
  });
  draft.exclusions.forEach((e, i) => {
    if (!plantLocalToUtc(e.from, draft.timezone)) errors[`exclusions.${i}.from`] = 'Enter the start';
    if (!plantLocalToUtc(e.to, draft.timezone)) errors[`exclusions.${i}.to`] = 'Enter the end';
    if (!e.reason.trim()) errors[`exclusions.${i}.reason`] = 'Enter a reason';
  });
  return errors;
}

export function validateCalendarDraft(draft: CalendarDraft): FieldErrors {
  const errors: FieldErrors = { ...templateErrors(draft.templates), ...listErrors(draft) };
  if (!LOCAL_TIME.test(draft.operationalDayStart)) errors.operationalDayStart = 'Use a time like 06:00';
  if (!LOCAL_DATE.test(draft.effectiveFrom)) errors.effectiveFrom = 'Enter the first production day';
  if (draft.effectiveTo && !LOCAL_DATE.test(draft.effectiveTo)) errors.effectiveTo = 'Enter a valid date';
  return errors;
}

const template = (t: TemplateRow): ShiftTemplate => ({
  name: t.name.trim(),
  startLocal: t.startLocal,
  endLocal: t.endLocal,
  ...(t.days.trim() ? { daysOfWeek: t.days.split(',').map((d) => Number(d.trim())) } : {}),
});

/** The definition part (also the inline preview candidate); no zone, the server uses the plant's. */
export function definitionOf(draft: CalendarDraft): CalendarDefinition {
  return {
    operationalDayStart: draft.operationalDayStart,
    shiftTemplates: draft.templates.map(template),
    holidays: draft.holidays.map((h) => ({ ...h, name: h.name.trim() })),
    exclusions: draft.exclusions.map((e) => ({
      from: plantLocalToUtc(e.from, draft.timezone) as string,
      to: plantLocalToUtc(e.to, draft.timezone) as string,
      reason: e.reason.trim(),
      kind: e.kind,
    })),
  };
}

export function calendarPatchBody(draft: CalendarDraft): CalendarPatchBody {
  return { ...definitionOf(draft), effectiveFrom: draft.effectiveFrom, effectiveTo: draft.effectiveTo || null };
}

export function calendarCreateBody(draft: CalendarDraft, scope: { siteId?: string; unitId?: string }): CalendarCreateBody {
  return { ...calendarPatchBody(draft), ...scope } as CalendarCreateBody;
}
