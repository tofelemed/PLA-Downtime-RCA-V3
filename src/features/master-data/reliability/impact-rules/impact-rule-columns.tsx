import type { ReactNode } from 'react';
import { VersionActions } from '@/features/plans-profiles-calendars/profiles/version-actions';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { EffectiveCell, StandbyCell, StateCell, type ImpactRule as Rule, type ImpactRuleColumnContext } from './impact-rule-cells';
import { impactText } from './impact-rule-text';

export type { ImpactRuleColumnContext } from './impact-rule-cells';

type Column = DataTableColumn<Rule>;

const actionsOf = (rule: Rule, context: ImpactRuleColumnContext): ReactNode => (
  <VersionActions resource="unit-impact-rules" id={rule.id} state={rule.state} timezone={context.timezone} authorId={rule.createdBy} confirmApprove version={rule.version} />
);

function wideColumns(context: ImpactRuleColumnContext): Column[] {
  return [
    { id: 'asset', header: 'Asset', cell: (r) => <span className="font-medium" data-testid="impact-rule-row">{context.assetLabel(r.assetId)}</span> },
    // the unit name keeps one line (UI review 51.6); asset, why and the impact words may wrap
    ...(context.withUnit ? [{ id: 'unit', header: 'Unit', nowrap: true, cell: (r: Rule) => context.unitName(r.unitId) }] : []),
    { id: 'mode', header: 'Impact on the unit', cell: (r) => impactText(r, context.share) },
    { id: 'standby', header: 'Standby', cell: (r) => <StandbyCell rule={r} context={context} /> },
    { id: 'reason', header: 'Why', cell: (r) => r.reason },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (r) => <EffectiveCell rule={r} context={context} /> },
    { id: 'state', header: 'State', cell: (r) => <StateCell rule={r} context={context} /> },
    ...(context.approver ? [{ id: 'actions', header: 'Actions', nowrap: true, cell: (r: Rule) => actionsOf(r, context) }] : []),
  ];
}

/** Below 640 px one stacked column (ruling 25): asset, unit, impact, standby, why, validity, state and audit, actions. */
function stackedColumns(context: ImpactRuleColumnContext): Column[] {
  const cell = (r: Rule) => (
    <StackedCell
      testId="impact-rule-stacked"
      lines={[
        { parts: [<span key="asset" data-testid="impact-rule-row">{context.assetLabel(r.assetId)}</span>], tone: 'strong' },
        { parts: context.withUnit ? [context.unitName(r.unitId)] : [], tone: 'muted' },
        { parts: [impactText(r, context.share)] },
        { parts: [<StandbyCell key="standby" rule={r} context={context} />] },
        { parts: [`Why: ${r.reason}`] },
        { parts: [<EffectiveCell key="effective" rule={r} context={context} />] },
        { parts: [<StateCell key="state" rule={r} context={context} />] },
      ]}
      action={context.approver ? actionsOf(r, context) : undefined}
    />
  );
  return [{ id: 'rule', header: 'Rule', cell }];
}

/** The rule columns: the wide table from 640 px, one stacked column below (page 51 rulings 22–25, 41). */
export function impactRuleColumns(context: ImpactRuleColumnContext, wide: boolean): Column[] {
  return wide ? wideColumns(context) : stackedColumns(context);
}
