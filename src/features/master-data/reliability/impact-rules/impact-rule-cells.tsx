import type { UnitImpactRuleView } from '@/api/v2/types/unit-impact';
import { DurationText } from '@/features/ux-kit/duration-text';
import type { NameResolver } from '@/features/ux-kit/labels/name-resolver';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { auditLine } from './impact-rule-text';

/** A rule as the list reads it, with the server's `inForce` mark (X-4). */
export type ImpactRule = UnitImpactRuleView;

export interface ImpactRuleColumnContext {
  unitName: (id: string) => string;
  /** the asset's code alone ("P-101"), or a word when the asset is not in the active list */
  assetCode: (id: string | null) => string;
  /** the asset's name alone ("Feed pump"), '—' when unknown */
  assetName: (id: string | null) => string;
  /** the server's fraction (0, 1] as a percentage text */
  share: (fraction: string) => string;
  shortDateTime: (iso: string) => string;
  timezone: string;
  names: NameResolver;
  /** the Unit column only for "All units" (ruling 22) */
  withUnit: boolean;
  /** Actions only for approvers (ruling 41) */
  approver: boolean;
}

type Rule = ImpactRule;

/** The standby's code, its name on hover; "No standby" on one line (UI review 51.6). */
export function StandbyCell({ rule, context }: { rule: Rule; context: ImpactRuleColumnContext }) {
  if (!rule.standbyAssetId) return <span className="whitespace-nowrap">No standby</span>;
  return <span title={context.assetName(rule.standbyAssetId)}>{context.assetCode(rule.standbyAssetId)}</span>;
}

/** The takeover window of a standby; "—" without one. */
export function TakeoverCell({ rule }: { rule: Rule }) {
  return rule.standbyAssetId ? <DurationText seconds={rule.takeoverSeconds} /> : <>—</>;
}

/** "From 17 Oct 06:00" open-ended, else the short range (ruling 23). */
export function EffectiveCell({ rule, context }: { rule: Rule; context: ImpactRuleColumnContext }) {
  if (!rule.effectiveTo) return <span className="whitespace-nowrap">From {context.shortDateTime(rule.effectiveFrom)}</span>;
  return <PlantTimeRange short from={rule.effectiveFrom} to={rule.effectiveTo} tz={context.timezone} />;
}

/**
 * The state badge (or the server's "In force" in its place, UI review 51.4) and the self-decision badge; who drafted and
 * approved it is the cell's hover (owner 14 Dec 2026: one value per cell).
 */
export function StateCell({ rule, context }: { rule: Rule; context: ImpactRuleColumnContext }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" title={auditLine(rule, context)} data-testid="impact-rule-state">
      <VersionStateBadge state={rule.state} inForce={rule.inForce} />
      <SelfDecisionBadge selfDecided={rule.selfDecided} />
    </span>
  );
}
