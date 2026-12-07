import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { versionStateOf } from '../source-authority/source-authority-v2.view';

/** Where a written plant-rule version stands (C02): a write answers `proposed` with `approvedAt` null. */
export interface PolicyVersionFacts {
  state: 'proposed' | 'approved' | 'rejected';
  approvedAt: string | null;
}

export function policyVersionFacts(row: AccountingPolicy): PolicyVersionFacts {
  return {
    state: versionStateOf(row),
    approvedAt: row.approvedAt ? new Date(row.approvedAt).toISOString() : null,
  };
}

/** The sentence every plant-rule write route's description carries (C02, owner N3 revised). */
export const PROPOSED_VERSION_NOTE =
  'Creates a proposed version (`state: proposed`, `approvedAt: null`) that is not in force; a second person ' +
  'approves it at `POST /v2/policy-versions/{id}/approve` (a SuperAdmin may approve its own draft, shown as ' +
  '`selfDecided`). ';
