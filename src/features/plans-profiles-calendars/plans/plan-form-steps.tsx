import type { FormStep } from '@/features/ux-kit/step-form';
import { stepBlockedReason, type PlanStepKey } from '../model/plan-form-steps';
import { keepsPlanUnit } from './plan-form-layout';
import { TargetsPart } from './plan-form-parts';
import { PlanStep, ProductsStep, ReviewStep, type PlanStepProps } from './plan-form-step-parts';

/**
 * The plan form's steps (owner 13 Dec 2026, step-wise instead of one long form): the plan and its window (the window
 * alone from version 2 on), the targets, the products (and manual shift targets), then the review with the change
 * reason. Each step's Next stays closed, saying why, until its fields pass the form's own checks.
 */
export function planFormSteps(input: PlanStepProps): FormStep[] {
  const { form, mode } = input;
  const blocked = (step: PlanStepKey) => stepBlockedReason(form.checks, step);
  return [
    { key: 'plan', label: keepsPlanUnit(mode) ? 'Window' : 'Plan & window', content: <PlanStep {...input} />, blockedReason: blocked('plan') },
    { key: 'targets', label: 'Targets', content: <TargetsPart form={form} />, blockedReason: blocked('targets') },
    { key: 'products', label: 'Products', content: <ProductsStep form={form} refs={input.refs} />, blockedReason: blocked('products') },
    { key: 'review', label: 'Review', content: <ReviewStep {...input} />, blockedReason: blocked('review') },
  ];
}
