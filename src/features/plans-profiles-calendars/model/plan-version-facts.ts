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

/** The plan's version in force: its approved version (a plan has at most one), else null. */
export function inForceOf(history: readonly VersionFacts[]): number | null {
  return history.find((v) => v.approvalState === 'approved')?.version ?? null;
}

/** How the latest version stands while the one in force is shown. */
const OPEN_WORDS: Readonly<Partial<Record<VersionFacts['approvalState'], string>>> = { draft: 'an open draft', submitted: 'submitted for approval' };

/**
 * A version other than the latest, opened read-only (Ask 34.3; UI review 34.13, owner D28): the version in force while
 * a later one is open, "Version 2 is in force: version 3 is an open draft."; an earlier one, "Version 1 is superseded:
 * version 2 is in force.". The note never calls a draft the plan of record.
 */
export function earlierVersionNote(version: VersionFacts, history: readonly VersionFacts[], current: number): string {
  const inForce = inForceOf(history) ?? (version.approvalState === 'approved' ? version.version : null);
  if (version.version === inForce) {
    const latest = history.find((v) => v.version === current);
    return `Version ${version.version} is in force: version ${current} is ${(latest && OPEN_WORDS[latest.approvalState]) ?? 'the latest version'}.`;
  }
  const state = labelOf(VERSION_STATE_LABELS, version.approvalState).toLowerCase();
  return `Version ${version.version} is ${state}: ${inForce === null ? `version ${current} is the latest version` : `version ${inForce} is in force`}.`;
}

/** A version select option, marking the version in force, never merely the latest: "Version 2 · Approved (in force)" (34.13). */
export function versionOptionLabel(version: VersionFacts, inForce: number | null): string {
  const state = labelOf(VERSION_STATE_LABELS, version.approvalState);
  return `Version ${version.version} · ${state}${version.version === inForce ? ' (in force)' : ''}`;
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
