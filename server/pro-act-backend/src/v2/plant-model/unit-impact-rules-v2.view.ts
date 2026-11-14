import { isInForceAt } from '../../code-library/version-in-force';
import { UnitImpactRule } from '../../plant-model/entities/unit-impact-rule.entity';
import {
  decimalText,
  VersionFields,
  versionFields,
} from '../profiles/profile-v2.view';

/** One version of a unit impact rule (plan 1.10, SME Q5 + D9); the fraction as a decimal string (API03). */
export interface UnitImpactRuleV2View extends VersionFields {
  id: string;
  unitId: string;
  assetId: string;
  mode: string;
  fraction: string | null;
  standbyAssetId: string | null;
  takeoverSeconds: number;
  reason: string;
  /** an approved version whose validity holds now (owner D24, X-4): the rule that applies to the asset's stops today */
  inForce: boolean;
}

export function toUnitImpactRuleView(
  row: UnitImpactRule,
): UnitImpactRuleV2View {
  return {
    id: row.id,
    unitId: row.unitId,
    assetId: row.assetId,
    mode: row.mode,
    fraction: row.fraction === null ? null : decimalText(row.fraction),
    standbyAssetId: row.standbyAssetId,
    takeoverSeconds: row.takeoverSeconds,
    reason: row.reason,
    inForce:
      row.state === 'approved' &&
      isInForceAt(row.effectiveFrom, row.effectiveTo, new Date()),
    ...versionFields(row),
  };
}
