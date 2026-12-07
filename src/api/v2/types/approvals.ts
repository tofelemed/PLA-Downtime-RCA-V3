import type { components } from '../schema';
export type ApprovalItem = components['schemas']['ApprovalItemView'];
/** The header badge's count-only read (P7 perf A). */
export type ApprovalInboxCount = components['schemas']['ApprovalInboxCountView'];
export type ApprovalAction = components['schemas']['ApprovalActionView']['action'];
export type ApprovalChangeField = components['schemas']['ApprovalChangeFieldView'];
export type ApprovalChanges = components['schemas']['ApprovalChangesView'];
export type ApprovalTarget = components['schemas']['ApprovalTargetView'];
/** Who decided a record that is no longer pending, when, how and why (page 42 Ask 42.1, owner D22). */
export type ApprovalOutcome = components['schemas']['ApprovalOutcomeView'];
export type ApprovalDecisionWord = ApprovalOutcome['decision'];
