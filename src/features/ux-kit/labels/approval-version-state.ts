import type { StatusTone } from '../status-tone';

/**
 * The one state a maker-checker version shows (page 38 ruling 6, page 57 ruling 7, page 58): "Approved" alone never
 * shows, it misstates an ended version. Each page keeps its own words for these states.
 */
export type ApprovalVersionState = 'waiting' | 'in_force' | 'approved_future' | 'ended' | 'rejected' | 'retired';

export interface ApprovalVersionFacts {
  /** the server's lifecycle word: draft / proposed (waiting), approved, rejected, retired */
  state: string;
  /** the server's mark for the approved version in force now */
  inForce: boolean;
  effectiveTo: string | null;
}

/**
 * The state from the server's `state`, `inForce` and `effectiveTo` only: nothing is compared with the clock in the
 * browser. Draft and proposed both wait; an approved version is in force, ended (it has an end and is not in force)
 * or not yet in force.
 */
export function approvalVersionStateOf({ state, inForce, effectiveTo }: ApprovalVersionFacts): ApprovalVersionState {
  if (state === 'draft' || state === 'proposed') return 'waiting';
  if (state === 'rejected') return 'rejected';
  if (state === 'retired') return 'retired';
  if (inForce) return 'in_force';
  return effectiveTo ? 'ended' : 'approved_future';
}

/** Waiting and approved-not-yet are info, in force success, ended and rejected neutral, retired unknown (neutral). */
export const APPROVAL_VERSION_TONES: Readonly<Record<ApprovalVersionState, StatusTone>> = {
  waiting: 'info',
  in_force: 'success',
  approved_future: 'info',
  ended: 'neutral',
  rejected: 'neutral',
  retired: 'neutral',
};
