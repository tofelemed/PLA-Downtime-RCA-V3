import { isSelfDecision } from '../../domain/approvals/self-decision';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import {
  LossAccountingPolicy,
  parseLossAccounting,
} from '../../periods/loss-accounting-policy';
import { LossAccountingInForce } from './loss-accounting-v2.service';
import {
  LossAccountingUnitV2View,
  UnitBasis,
} from './loss-accounting-unit-basis';
import {
  SourceAuthorityVersionState as LossAccountingVersionState,
  versionStateOf,
} from '../source-authority/source-authority-v2.view';

/** The policy as the v2 API returns it: no day start (Task 1.5), no grain and no accounting unit (P4 4.2b). */
export type LossAccountingPolicyV2View = Omit<
  LossAccountingPolicy,
  'legacyAccountingUnitId'
>;

/** The loss accounting version in force, with the unit's basis and grain on the date (P4 4.2b). */
export interface LossAccountingV2View {
  policyId: string;
  version: number;
  unitId: string | null;
  effectiveFrom: string;
  notes: string | null;
  policy: LossAccountingPolicyV2View;
  /** the queried unit's basis and grain on the date; null without `unitId` or without a plant clock */
  unit: LossAccountingUnitV2View | null;
  /** some unit of the plant is declared on the date (a declared version and a PLA cadence row) */
  anyDeclared: boolean;
}

/** One loss accounting version (draft, approved or rejected) as the v2 API returns it. */
export interface LossAccountingVersionV2View {
  id: string;
  version: number;
  /** null = tenant-wide */
  unitId: string | null;
  state: LossAccountingVersionState;
  /** approved and in force now for its scope */
  inForce: boolean;
  /** a draft's is its creation; approval moves it to the approval instant (or the requested backdate) */
  effectiveFrom: string;
  effectiveTo: string | null;
  /** the version in force the draft was prepared from */
  basedOnId: string | null;
  createdBy: string | null;
  createdAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  /** approved or rejected by its own author: a SuperAdmin self-decision */
  selfDecided: boolean;
  notes: string | null;
  /** commissioning backdate: the past instant it takes effect from on approval, and why (null = approval time) */
  requestedEffectiveFrom: string | null;
  backdateReason: string | null;
  policy: LossAccountingPolicyV2View;
}

/** The fields of a parsed policy the API shows (never the legacy accounting unit). */
function policyView(policy: LossAccountingPolicy): LossAccountingPolicyV2View {
  return {
    lossBasis: policy.lossBasis,
    targetSource: policy.targetSource,
    accountingProductId: policy.accountingProductId,
    stopsCrossCheck: policy.stopsCrossCheck,
    identityTolerance: policy.identityTolerance,
  };
}

const iso = (value: Date | null): string | null =>
  value ? new Date(value).toISOString() : null;

export function toLossAccountingView(
  found: LossAccountingInForce,
  basis: UnitBasis,
): LossAccountingV2View {
  return {
    policyId: found.row.id,
    version: found.row.version,
    unitId: found.row.unitId,
    effectiveFrom: new Date(found.row.effectiveFrom).toISOString(),
    notes: found.row.notes,
    policy: policyView(found.body),
    unit: basis.unit,
    anyDeclared: basis.anyDeclared,
  };
}

export function toLossAccountingVersionView(
  row: AccountingPolicy,
  now: Date = new Date(),
): LossAccountingVersionV2View {
  const state = versionStateOf(row);
  const from = new Date(row.effectiveFrom);
  const to = row.effectiveTo ? new Date(row.effectiveTo) : null;
  return {
    id: row.id,
    version: row.version,
    unitId: row.unitId,
    state,
    inForce: state === 'approved' && from <= now && (!to || to > now),
    effectiveFrom: from.toISOString(),
    effectiveTo: iso(to),
    basedOnId: row.basedOnId,
    createdBy: row.createdBy,
    createdAt: new Date(row.createdAt).toISOString(),
    approvedBy: row.approvedBy,
    approvedAt: iso(row.approvedAt),
    rejectedBy: row.rejectedBy,
    rejectedAt: iso(row.rejectedAt),
    rejectionReason: row.rejectionReason,
    selfDecided: isSelfDecision(row.approvedBy ?? row.rejectedBy, [
      row.createdBy,
    ]),
    notes: row.notes,
    requestedEffectiveFrom: iso(row.requestedEffectiveFrom),
    backdateReason: row.backdateReason,
    policy: policyView(parseLossAccounting(row.body)),
  };
}
