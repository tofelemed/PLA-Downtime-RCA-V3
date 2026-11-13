import type { ApprovalState } from '@/api/v2/types/plans';

/** What a plan form address shows (page 35 ruling 10, Ask 35.1 (b)): the form, the refusal, or a notice in place. */
export type PlanFormGate = 'form' | 'no-write' | 'frozen' | 'submitted' | 'open-exists';

export type PlanFormGateInput =
  | { kind: 'create'; canWritePlans: boolean }
  /** `version`: the version the address edits, or the plan's current version for a new one */
  | { kind: 'edit' | 'new-version'; version: { approvalState: ApprovalState }; canWritePlans: boolean };

const isOpen = (state: ApprovalState) => state === 'draft' || state === 'submitted';

/**
 * The form opens only where the server would save it: a role that cannot write plans gets the refusal; an approved or
 * superseded version never changes; a submitted one changes after it is returned; a new version waits while one is open.
 */
export function planFormGate(input: PlanFormGateInput): PlanFormGate {
  if (!input.canWritePlans) return 'no-write';
  if (input.kind === 'create') return 'form';
  const state = input.version.approvalState;
  if (input.kind === 'new-version') return isOpen(state) ? 'open-exists' : 'form';
  if (state === 'submitted') return 'submitted';
  return isOpen(state) ? 'form' : 'frozen';
}
