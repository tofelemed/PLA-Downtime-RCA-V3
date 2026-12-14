import { createElement } from 'react';
import type { FormStep } from '@/features/ux-kit/step-form';
import { stepBlockedReason, type UserStepKey } from '../model/user-steps';
import { AccountStep, PlantAccessStep, ReviewStep, RolesStep, type UserStepsInput } from './user-step-parts';

export type { UserStepsInput } from './user-step-parts';

const LABELS: Readonly<Record<UserStepKey, string>> = { account: 'Account', roles: 'Roles', access: 'Plant access', review: 'Review' };

/** The step keys of a form: a new user also gets Plant access; an edit changes access on the user page. */
export function userStepKeys(mode: 'create' | 'edit'): UserStepKey[] {
  return mode === 'create' ? ['account', 'roles', 'access', 'review'] : ['account', 'roles', 'review'];
}

const CONTENT: Readonly<Record<UserStepKey, (input: UserStepsInput) => JSX.Element>> = {
  account: AccountStep,
  roles: RolesStep,
  access: PlantAccessStep,
  review: ReviewStep,
};

/** The steps of the new-user and edit-user forms (owner 14 Dec 2026): Account → Roles → Plant access → Review. */
export function userSteps(input: UserStepsInput): FormStep[] {
  return userStepKeys(input.mode).map((key) => {
    return { key, label: LABELS[key], content: createElement(CONTENT[key], input), blockedReason: stepBlockedReason(key, input.checks) };
  });
}
