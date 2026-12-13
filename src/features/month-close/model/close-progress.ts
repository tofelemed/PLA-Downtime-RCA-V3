import type { MonthCloseView, PersonRef } from '@/api/v2/types/month-close';
import type { StatusTone } from '@/features/ux-kit/status-tone';
import { roleListLabel } from '@/features/ux-kit/labels';
import { closeBlockersOf } from './close-blockers';

/** The five steps of a month close, in work order (owner decision 1, 13 Dec 2026). */
export type ProgressKey = 'prerequisites' | 'quantities' | 'materiality' | 'finance' | 'lock';

export type ProgressStatus = 'done' | 'current' | 'pending' | 'not-required';

/** The step's own command in `CloseActions` terms (the prerequisites have none). */
export type StepCommand = 'close' | 'review' | 'signOff' | 'lock';

export interface ProgressStep {
  key: ProgressKey;
  label: string;
  status: ProgressStatus;
  /** the badge word and tone: the status, or for the prerequisites what holds them */
  badge: { text: string; tone: StatusTone };
  command: StepCommand | null;
  /** who signed the step and when, once it is signed */
  signed: { who: PersonRef; at: string | null } | null;
  /** who signs it, while it is not signed yet */
  role: string | null;
}

const STATUS_BADGE: Readonly<Record<ProgressStatus, ProgressStep['badge']>> = {
  done: { text: 'Done', tone: 'success' },
  current: { text: 'Current', tone: 'info' },
  pending: { text: 'Pending', tone: 'neutral' },
  'not-required': { text: 'Not required', tone: 'neutral' },
};

const FINANCE_ROLE = 'Finance approver';

/** The prerequisites' badge: met, or what still holds them (the server's counts and policy only). */
function prerequisitesBadge(view: MonthCloseView): ProgressStep['badge'] {
  if (view.state !== 'open' || view.prerequisites.met) return { text: 'Met', tone: 'success' };
  const blockers = closeBlockersOf(view);
  if (blockers[0] === 'not-started') return { text: 'Month not started', tone: 'neutral' };
  if (blockers.length === 1 && blockers[0] === 'not-ended') return { text: 'Month not ended', tone: 'neutral' };
  return { text: 'Not met', tone: 'warning' };
}

function materialityStatus(view: MonthCloseView): ProgressStatus {
  const { state, signOffs, policy } = view;
  if (signOffs.materialityReviewedBy) return 'done';
  if (signOffs.materialityRequired) return state === 'quantities_closed' ? 'current' : state === 'open' ? 'pending' : 'done';
  return state === 'open' && policy.materialityEnabled ? 'pending' : 'not-required';
}

function financeStatus(view: MonthCloseView): ProgressStatus {
  if (view.state === 'finance_signed_off' || view.state === 'locked') return 'done';
  if (view.state === 'open') return 'pending';
  const needsReview = view.signOffs.materialityRequired && !view.signOffs.materialityReviewedBy;
  return needsReview ? 'pending' : 'current';
}

function statusOf(view: MonthCloseView, key: Exclude<ProgressKey, 'prerequisites'>): ProgressStatus {
  const { state, prerequisites } = view;
  if (key === 'quantities') return state !== 'open' ? 'done' : prerequisites.met ? 'current' : 'pending';
  if (key === 'materiality') return materialityStatus(view);
  if (key === 'finance') return financeStatus(view);
  return state === 'locked' ? 'done' : state === 'finance_signed_off' ? 'current' : 'pending';
}

const signedOf = (who: PersonRef | null, at: string | null) => (who ? { who, at } : null);

interface SigningSpec {
  key: Exclude<ProgressKey, 'prerequisites'>;
  label: string;
  command: StepCommand;
  signed: ProgressStep['signed'];
  role: string;
}

function signingSpecs(view: MonthCloseView): SigningSpec[] {
  const s = view.signOffs;
  return [
    { key: 'quantities', label: 'Quantities closed', command: 'close', signed: signedOf(s.quantitiesClosedBy, s.quantitiesClosedAt), role: 'Manager approver' },
    { key: 'materiality', label: 'Materiality', command: 'review', signed: signedOf(s.materialityReviewedBy, s.materialityReviewedAt), role: roleListLabel(view.policy.materialityReviewerRoles) },
    { key: 'finance', label: 'Finance sign-off', command: 'signOff', signed: signedOf(s.financeSignedOffBy, s.financeSignedOffAt), role: FINANCE_ROLE },
    { key: 'lock', label: 'Locked', command: 'lock', signed: signedOf(s.lockedBy, s.lockedAt), role: FINANCE_ROLE },
  ];
}

/**
 * The month close as a progress line (owner decision 1): Prerequisites → Quantities closed → Materiality (when required)
 * → Finance sign-off → Locked, each done, current, pending or not required. Display only: the server decides every step.
 */
export function progressOf(view: MonthCloseView): ProgressStep[] {
  const prerequisites: ProgressStep = {
    key: 'prerequisites', label: 'Prerequisites', status: view.state !== 'open' || view.prerequisites.met ? 'done' : 'current',
    badge: prerequisitesBadge(view), command: null, signed: null, role: null,
  };
  const signing = signingSpecs(view).map((spec): ProgressStep => {
    const status = statusOf(view, spec.key);
    return { ...spec, status, badge: STATUS_BADGE[status], signed: spec.signed, role: spec.signed ? null : spec.role };
  });
  return [prerequisites, ...signing];
}
