import type { PlanVersionView, PlanView } from '@/api/v2/types/plans';
import { labelOf, VERSION_STATE_LABELS } from '@/features/ux-kit/labels';
import { isOpenVersion } from './plan-form';

/** Why "Edit draft" is disabled on a submitted version (page 34 ruling 11). */
export const SUBMITTED_EDIT_REASON = 'Submitted for approval: an approver returns it to draft before it changes.';

/** Why "Approve" is disabled before the periods exist (ruling 11; the server answers 409 PERIODS_NOT_GENERATED). */
export const PERIODS_FIRST_REASON = 'Generate the periods first: approval needs them.';

type VersionFacts = Pick<PlanVersionView, 'version' | 'approvalState'>;

/** The plan's approved version other than `version` (the one approving it would supersede), else null. */
export function approvedOtherThan(version: Pick<PlanVersionView, 'version'>, history: readonly VersionFacts[]): number | null {
  return history.find((v) => v.approvalState === 'approved' && v.version !== version.version)?.version ?? null;
}

/** Under an open version: "Version 1 stays in force until this version is approved." (page 34 Ask 34.2), else null. */
export function inForceSentence(version: VersionFacts, history: readonly VersionFacts[]): string | null {
  if (!isOpenVersion(version)) return null;
  const inForce = approvedOtherThan(version, history);
  return inForce === null ? null : `Version ${inForce} stays in force until this version is approved.`;
}

/** An earlier version opened read-only: "Version 1 is superseded: version 2 is the current version." (Ask 34.3). */
export function earlierVersionNote(version: VersionFacts, current: number): string {
  return `Version ${version.version} is ${labelOf(VERSION_STATE_LABELS, version.approvalState).toLowerCase()}: version ${current} is the current version.`;
}

/** A version select option: "Version 2 · Approved (current)" (ruling 3). */
export function versionOptionLabel(version: VersionFacts, current: number): string {
  const state = labelOf(VERSION_STATE_LABELS, version.approvalState);
  return `Version ${version.version} · ${state}${version.version === current ? ' (current)' : ''}`;
}

export type ReviewState = 'submitted' | 'returned' | 'unsubmitted' | null;

/**
 * Where the open version stands in review (ruling 11): submitted (with a submission time), returned to its author (a
 * return recorded after this version was created), a draft not submitted yet, or nothing to say.
 */
export function reviewStateOf(plan: Pick<PlanView, 'review'>, version: Pick<PlanVersionView, 'approvalState' | 'createdAt'>): ReviewState {
  const review = plan.review;
  if (version.approvalState === 'submitted') return review?.submittedAt ? 'submitted' : null;
  if (version.approvalState !== 'draft') return null;
  // a return recorded before this version existed belongs to an earlier version
  const returned = Boolean(review?.returnReason) && review?.returnedAt != null && review.returnedAt >= version.createdAt;
  return returned ? 'returned' : 'unsubmitted';
}
