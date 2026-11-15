import type { UnitImpactRuleView } from '@/api/v2/types/unit-impact';
import { DurationText } from '@/features/ux-kit/duration-text';
import type { NameResolver } from '@/features/ux-kit/labels/name-resolver';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';

/** A rule as the list reads it, with the server's `inForce` mark (X-4). */
export type ImpactRule = UnitImpactRuleView;

export interface ImpactRuleColumnContext {
  unitName: (id: string) => string;
  assetLabel: (id: string | null) => string;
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

/** "P-101B — Spare feed pump · within 1 min" or "No standby" (ruling 23). */
export function StandbyCell({ rule, context }: { rule: Rule; context: ImpactRuleColumnContext }) {
  // a two-word absence phrase never splits (UI review 51.6)
  if (!rule.standbyAssetId) return <span className="whitespace-nowrap">No standby</span>;
  return (
    <span>
      {context.assetLabel(rule.standbyAssetId)} · within <DurationText seconds={rule.takeoverSeconds} />
    </span>
  );
}

/** "From 17 Oct 06:00" open-ended, else the short range (ruling 23). */
export function EffectiveCell({ rule, context }: { rule: Rule; context: ImpactRuleColumnContext }) {
  if (!rule.effectiveTo) return <span className="whitespace-nowrap">From {context.shortDateTime(rule.effectiveFrom)}</span>;
  return <PlantTimeRange short from={rule.effectiveFrom} to={rule.effectiveTo} tz={context.timezone} />;
}

/** "Version 1 · drafted by Farid · approved by Reza, 17 Oct 10:12" (page 51 Ask 51.3, X-4); a draft names its author. */
function auditLine(rule: Rule, context: ImpactRuleColumnContext): string {
  const parts = [`Version ${rule.version}`];
  if (rule.createdBy) parts.push(`drafted by ${context.names.nameOf(rule.createdBy)}`);
  if (rule.approvedBy) parts.push(`approved by ${context.names.nameOf(rule.approvedBy)}${rule.approvedAt ? `, ${context.shortDateTime(rule.approvedAt)}` : ''}`);
  return parts.join(' · ');
}

/**
 * The state badge (or the server's "In force" in its place, UI review 51.4), the self-decision badge and the audit line
 * (rulings 24, 41).
 */
export function StateCell({ rule, context }: { rule: Rule; context: ImpactRuleColumnContext }) {
  return (
    <div className="space-y-1" data-testid="impact-rule-state">
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <VersionStateBadge state={rule.state} inForce={rule.inForce} />
        <SelfDecisionBadge selfDecided={rule.selfDecided} />
      </span>
      <p className="text-xs text-muted-foreground" data-testid="impact-rule-audit">
        {auditLine(rule, context)}
      </p>
      {!context.approver && rule.state === 'retired' && <p className="text-xs text-muted-foreground">Retired — kept as history</p>}
    </div>
  );
}
