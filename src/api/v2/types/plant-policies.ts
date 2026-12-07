import type { components, operations } from '../schema';

/**
 * Plant rules of the generic maker-checker module (backend `src/policies/`, `src/v2/plant-policies/`, D-P6-1): month
 * close, reconciliation deadlines, coverage gate, tolerance and coding gates, OEE rules, RCA triggers and work reminders. A draft comes
 * into force only once another approver approves it (a SuperAdmin may approve its own, shown as `selfDecided`).
 */
export type PlantPolicyKind = operations['PolicyVersionsV2Controller_current_v2']['parameters']['query']['kind'];
export type PolicyVersionState = NonNullable<operations['PolicyVersionsV2Controller_list_v2']['parameters']['query']['state']>;

/**
 * `PolicyVersionV2View` (backend `policy-versions-v2.view.ts`). The OpenAPI snapshot declares no response bodies, so
 * the view is mirrored here by hand, as `envelopes.ts` does for the list envelope.
 */
export interface PolicyVersionView {
  id: string;
  kind: PlantPolicyKind;
  /** null = the whole plant */
  unitId: string | null;
  version: number;
  state: PolicyVersionState;
  /** a person approved it; a version approved by a migration or a built-in seed is not signed off */
  signedOff: boolean;
  /** the stored rule body (older versions may lack options added later) */
  body: Record<string, unknown>;
  effectiveFrom: string;
  effectiveTo: string | null;
  requestedEffectiveFrom: string | null;
  backdateReason: string | null;
  /** the version in force the draft was prepared from (null: none was in force) */
  basedOnId: string | null;
  notes: string | null;
  createdBy: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  /** who approved when no person did (owner N2), e.g. 'migration' */
  approvedByService: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  /** a SuperAdmin decided its own draft (owner N3 revised) */
  selfDecided: boolean;
}

/** `PolicyCurrentV2View`: the version in force of a scope and the drafts prepared from it (stale drafts are not here). */
export interface PolicyCurrentView {
  kind: PlantPolicyKind;
  unitId: string | null;
  inForce: PolicyVersionView | null;
  drafts: PolicyVersionView[];
}

export type MonthClosePolicyBody = components['schemas']['MonthClosePolicyCreateDto'];
export type SlaPolicyBody = components['schemas']['ReconciliationSlaPolicyCreateDto'];
export type CoverageGatePolicyBody = components['schemas']['CoverageGatePolicyCreateDto'];
export type TolerancePolicyBody = components['schemas']['ToleranceCreateDto'];
export type OeeCorePolicyBody = components['schemas']['OeeCoreCreateDto'];
export type WorkReminderPolicyBody = components['schemas']['WorkReminderPolicyCreateDto'];
export type PolicyRejectBody = components['schemas']['PolicyVersionRejectDto'];

export interface PolicyDecisionInput {
  id: string;
  decision: 'approve' | 'reject';
  reason?: string;
}
