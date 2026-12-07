import { isSelfDecision } from '../../domain/approvals/self-decision';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import {
  isPlantPolicyKind,
  PlantPolicyKind,
} from '../../policies/plant-policy-kinds';
import { versionStateOf } from '../source-authority/source-authority-v2.view';

/** One plant-rule version (draft, approved or rejected) as the v2 API returns it. */
export interface PolicyVersionV2View {
  id: string;
  kind: PlantPolicyKind;
  /** null = the whole plant */
  unitId: string | null;
  version: number;
  state: 'proposed' | 'approved' | 'rejected';
  /** a person approved it (`approvedBy` set); a version approved by a migration or a built-in seed is not signed off */
  signedOff: boolean;
  body: Record<string, unknown>;
  /** a draft's is its requested backdate or creation; approval moves it to the approval instant (or the backdate) */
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
  /** who approved when no person did (owner N2): the service of its approval history entry, e.g. 'migration' */
  approvedByService: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  /** a SuperAdmin decided its own draft (owner N3 revised); actor and time are the approval's (else the rejection's) */
  selfDecided: boolean;
}

/** The version in force of a scope and the drafts that can still be approved on top of it. */
export interface PolicyCurrentV2View {
  kind: PlantPolicyKind;
  unitId: string | null;
  inForce: PolicyVersionV2View | null;
  /** pending drafts of the scope prepared from the version in force (a stale draft is listed by `GET policy-versions`) */
  drafts: PolicyVersionV2View[];
}

const iso = (value: Date | null): string | null =>
  value ? new Date(value).toISOString() : null;

/** The plant-rule kind of a row the plant-rule services read (they never read another kind). */
function plantKindOf(row: AccountingPolicy): PlantPolicyKind {
  if (!isPlantPolicyKind(row.policyKind)) {
    throw new Error(`${row.policyKind} is not a plant-rule kind`);
  }
  return row.policyKind;
}

/** The view of a stored plant-rule version; `approvedByService` is read from its history by the caller. */
export function toPolicyVersionView(
  row: AccountingPolicy,
  approvedByService: string | null = null,
): PolicyVersionV2View {
  return {
    id: row.id,
    kind: plantKindOf(row),
    unitId: row.unitId,
    version: row.version,
    state: versionStateOf(row),
    signedOff: row.approvedBy !== null,
    body: row.body,
    effectiveFrom: new Date(row.effectiveFrom).toISOString(),
    effectiveTo: iso(row.effectiveTo),
    requestedEffectiveFrom: iso(row.requestedEffectiveFrom),
    backdateReason: row.backdateReason,
    basedOnId: row.basedOnId,
    notes: row.notes,
    createdBy: row.createdBy,
    approvedBy: row.approvedBy,
    approvedAt: iso(row.approvedAt),
    approvedByService: row.approvedBy === null ? approvedByService : null,
    rejectedBy: row.rejectedBy,
    rejectedAt: iso(row.rejectedAt),
    rejectionReason: row.rejectionReason,
    selfDecided: isSelfDecision(row.approvedBy ?? row.rejectedBy, [
      row.createdBy,
    ]),
  };
}
