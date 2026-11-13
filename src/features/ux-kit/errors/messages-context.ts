import type { ErrorMessage } from './error-message';

/**
 * Codes worded for one kind of screen, passed as `context` to `describeError` / `FriendlyErrorAlert`.
 * A generic code keeps its meaning in `ERROR_MESSAGES` everywhere else.
 */

/** Plant-wide policy versions (stop and plan policy): a unit-scoped approver writing for the whole plant. */
export const PLANT_WIDE_POLICY_MESSAGES: Readonly<Record<string, ErrorMessage>> = {
  TENANT_SCOPE_REQUIRED: {
    title: 'A plant-wide policy needs an approver for the whole plant',
    text: 'Your approval covers only some units. Choose one of your units, or ask a plant-level approver to change the plant-wide setting.',
  },
};

/**
 * Propose an actuals adjustment (page 11 ruling 11): a signed change that may be negative, a measurement window that
 * must lie inside the product's time in the period, and a product part replaced by a recalculation.
 */
export const ADJUSTMENT_MESSAGES: Readonly<Record<string, ErrorMessage>> = {
  INVALID_QUANTITY: { title: 'The change cannot be zero', text: 'Enter a positive or a negative number; a negative number lowers the figure.' },
  INVALID_RANGE: { title: 'The measurement window is outside this product’s time', text: 'Enter both ends within the product’s time in the period, the end after the start.' },
  SLICE_SUPERSEDED: { title: 'This product’s part of the period was replaced', text: 'The period was recalculated. Reload the page and choose the product again.' },
};

/**
 * Record a product disposition (page 12 ruling 13): a production interval that may not end in the future, a recovery
 * of an approved downgrade, transition off-grade or rework in its unit, and a correction of an approved disposition.
 * RECOVERY_EXCEEDS_DISPOSITION has a title only: the server's sentence names the quantity left to recover.
 */
export const DISPOSITION_MESSAGES: Readonly<Record<string, ErrorMessage>> = {
  INVALID_RANGE: { title: 'The production interval is not valid', text: 'The end must be after the start and not in the future; a recovery starts after the disposition it recovers.' },
  UOM_MISMATCH: { title: 'The unit does not match the original', text: 'A recovery is recorded in the unit of the disposition it recovers.' },
  NOT_RECOVERABLE: { title: 'This disposition cannot be recovered', text: 'Only an approved downgrade, transition off-grade or rework is recovered. Choose another one under Recovers.' },
  INVALID_RECOVERY: { title: 'The disposition to recover is not approved', text: 'Choose another one under Recovers.' },
  INVALID_SUPERSEDE: { title: 'This disposition can no longer be corrected', text: 'It is not approved any more, or another correction of it was approved. See its state on Actuals & quality.' },
  RECOVERY_EXCEEDS_DISPOSITION: { title: 'More than is left to recover' },
};
