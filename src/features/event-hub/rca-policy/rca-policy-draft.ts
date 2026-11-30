import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import type { RcaPolicyInput, RcaPolicyVersion, RcaRepeatMatch } from './rca-policy-api';

/** The editable fields of a new RCA trigger policy version, as typed (SME D17 / CA8). */
export interface RcaPolicyDraft {
  durationMinutes: string;
  repeatCount: string;
  repeatWindowDays: string;
  repeatMatch: RcaRepeatMatch;
  autoCreate: 'recommend' | 'create';
  /** in USD, the only currency (owner decision 9); '' = no cost trigger */
  costThreshold: string;
  /** percent of the unit's daily plan; '' = off */
  lostQuantityPercent: string;
  /** comma-separated asset criticalities that count as critical */
  criticalities: string;
  /** production threshold factor of critical assets, e.g. 0.5 */
  criticalFactor: string;
  /** cumulative same-mode downtime (hours) within days; '' = off */
  cumulativeHours: string;
  cumulativeDays: string;
  notes: string;
}

const text = (value: number | null) => (value === null ? '' : String(value));

export function draftOf(policy: RcaPolicyVersion): RcaPolicyDraft {
  return {
    durationMinutes: String(Math.round(policy.durationThresholdSeconds / 60)),
    repeatCount: String(policy.repeatCount),
    repeatWindowDays: String(policy.repeatWindowDays),
    repeatMatch: policy.repeatMatch,
    autoCreate: policy.autoCreate,
    // a D13 limit without currency is inert (cost trigger off): it is not copied, or it would be saved as a USD limit
    costThreshold: policy.costCurrency ? text(policy.costThreshold) : '',
    lostQuantityPercent: policy.lostQuantityShareOfDailyPlan === null ? '' : String(policy.lostQuantityShareOfDailyPlan * 100),
    criticalities: policy.criticalAssets.criticalities.join(', '),
    criticalFactor: String(policy.criticalAssets.thresholdFactor),
    cumulativeHours: policy.cumulative ? String(policy.cumulative.downtimeSeconds / 3600) : '',
    cumulativeDays: policy.cumulative ? String(policy.cumulative.windowDays) : '',
    notes: '',
  };
}

const wholeNumber = (value: string, min: number) => (/^\d+$/.test(value.trim()) && Number(value) >= min ? Number(value) : null);
const decimal = (value: string) => (/^\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : null);

/** The money limit with its currency, USD (finance sets the amount, D17); undefined when not an amount. */
function costOf(draft: RcaPolicyDraft): Pick<RcaPolicyInput, 'costThreshold' | 'costCurrency'> | undefined {
  if (draft.costThreshold.trim() === '') return { costThreshold: null, costCurrency: null };
  const amount = decimal(draft.costThreshold);
  if (amount === null) return undefined;
  return { costThreshold: amount, costCurrency: REPORTING_CURRENCY };
}

function shareOf(draft: RcaPolicyDraft): number | null | undefined {
  if (draft.lostQuantityPercent.trim() === '') return null;
  const percent = decimal(draft.lostQuantityPercent);
  return percent !== null && percent > 0 && percent <= 100 ? percent / 100 : undefined;
}

function cumulativeOf(draft: RcaPolicyDraft): RcaPolicyInput['cumulative'] | undefined {
  if (draft.cumulativeHours.trim() === '' && draft.cumulativeDays.trim() === '') return null;
  const hours = decimal(draft.cumulativeHours);
  const days = wholeNumber(draft.cumulativeDays, 1);
  if (hours === null || hours <= 0 || days === null) return undefined;
  return { windowDays: days, downtimeSeconds: Math.round(hours * 3600) };
}

function criticalOf(draft: RcaPolicyDraft): RcaPolicyInput['criticalAssets'] | undefined {
  const factor = decimal(draft.criticalFactor);
  if (factor === null || factor <= 0 || factor > 1) return undefined;
  const criticalities = draft.criticalities.split(',').map((value) => value.trim()).filter(Boolean);
  return { criticalities, thresholdFactor: factor };
}

/** The request of a draft, or null while a value is missing or out of range (the server re-validates). */
export function inputOf(draft: RcaPolicyDraft, unitId: string | null): RcaPolicyInput | null {
  const minutes = wholeNumber(draft.durationMinutes, 0);
  const repeatCount = wholeNumber(draft.repeatCount, 1);
  const repeatWindowDays = wholeNumber(draft.repeatWindowDays, 1);
  const cost = costOf(draft);
  const share = shareOf(draft);
  const cumulative = cumulativeOf(draft);
  const criticalAssets = criticalOf(draft);
  if (minutes === null || repeatCount === null || repeatWindowDays === null) return null;
  if (!cost || share === undefined || cumulative === undefined || !criticalAssets) return null;
  const notes = draft.notes.trim();
  return {
    unitId,
    durationThresholdSeconds: minutes * 60,
    repeatCount,
    repeatWindowDays,
    repeatMatch: draft.repeatMatch,
    autoCreate: draft.autoCreate,
    ...cost,
    lostQuantityShareOfDailyPlan: share,
    criticalAssets,
    cumulative,
    ...(notes ? { notes } : {}),
  };
}

/** A message per trigger field (ruling 13); keys are the draft's fields. */
export type DraftErrors = Partial<Record<keyof RcaPolicyDraft, string>>;

const ONE_OR_MORE = 'Enter a whole number of 1 or more';
const BAD_ACTOR_PAIR = 'Enter hours above 0 and whole days of 1 or more, or leave both empty';

/** The bad-actor pair is both or neither: the message on the field of the pair that is wrong. */
function cumulativeErrors(draft: RcaPolicyDraft): DraftErrors {
  if (cumulativeOf(draft) !== undefined) return {};
  const hours = decimal(draft.cumulativeHours);
  const errors: DraftErrors = {};
  if (hours === null || hours <= 0) errors.cumulativeHours = BAD_ACTOR_PAIR;
  if (wholeNumber(draft.cumulativeDays, 1) === null) errors.cumulativeDays = BAD_ACTOR_PAIR;
  return errors;
}

/** The money limit: an amount or nothing. */
function costErrors(draft: RcaPolicyDraft): DraftErrors {
  return costOf(draft) ? {} : { costThreshold: 'Enter an amount, or leave it empty' };
}

/** A message per field from the same checks as `inputOf`: no message means the draft makes a request. */
export function draftErrors(draft: RcaPolicyDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (wholeNumber(draft.durationMinutes, 0) === null) errors.durationMinutes = 'Enter a whole number of minutes, 0 or more';
  if (wholeNumber(draft.repeatCount, 1) === null) errors.repeatCount = ONE_OR_MORE;
  if (wholeNumber(draft.repeatWindowDays, 1) === null) errors.repeatWindowDays = ONE_OR_MORE;
  if (shareOf(draft) === undefined) errors.lostQuantityPercent = 'Enter a share above 0, up to 100 %';
  if (!criticalOf(draft)) errors.criticalFactor = 'Enter a factor above 0, up to 1';
  return { ...errors, ...cumulativeErrors(draft), ...costErrors(draft) };
}
