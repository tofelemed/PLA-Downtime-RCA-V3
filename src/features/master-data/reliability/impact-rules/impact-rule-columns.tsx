import type { ReactNode } from 'react';
import { VersionActions } from '@/features/plans-profiles-calendars/profiles/version-actions';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { EffectiveCell, StandbyCell, StateCell, TakeoverCell, type ImpactRule as Rule, type ImpactRuleColumnContext } from './impact-rule-cells';
import { impactText } from './impact-rule-text';

export type { ImpactRuleColumnContext } from './impact-rule-cells';

type Column = DataTableColumn<Rule>;

const actionsOf = (rule: Rule, context: ImpactRuleColumnContext): ReactNode => (
  <VersionActions resource="unit-impact-rules" id={rule.id} state={rule.state} timezone={context.timezone} authorId={rule.createdBy} confirmApprove version={rule.version} />
);

/** One value per cell (owner 14 Dec 2026): the asset's code and name apart, the standby and its takeover apart. */
function wideColumns(context: ImpactRuleColumnContext): Column[] {
  return [
    { id: 'asset', header: 'Asset', nowrap: true, cell: (r) => <span data-testid="impact-rule-row">{context.assetCode(r.assetId)}</span> },
    { id: 'name', header: 'Name', cell: (r) => context.assetName(r.assetId) },
    // the unit name keeps one line (UI review 51.6)
    ...(context.withUnit ? [{ id: 'unit', header: 'Unit', nowrap: true, cell: (r: Rule) => context.unitName(r.unitId) }] : []),
    { id: 'mode', header: 'Impact', cell: (r) => impactText(r, context.share) },
    { id: 'standby', header: 'Standby', nowrap: true, cell: (r) => <StandbyCell rule={r} context={context} /> },
    { id: 'takeover', header: 'Takeover', nowrap: true, cell: (r) => <TakeoverCell rule={r} /> },
    { id: 'reason', header: 'Why', cell: (r) => r.reason },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (r) => <EffectiveCell rule={r} context={context} /> },
    { id: 'state', header: 'State', cell: (r) => <StateCell rule={r} context={context} /> },
    ...(context.approver ? [{ id: 'actions', header: 'Actions', nowrap: true, cell: (r: Rule) => actionsOf(r, context) }] : []),
  ];
}

/** Below 640 px one stacked column (ruling 25): asset, unit, impact, standby, why, validity, state, actions. */
function stackedColumns(context: ImpactRuleColumnContext): Column[] {
  const cell = (r: Rule) => (
    <StackedCell
      testId="impact-rule-stacked"
      lines={[
        { parts: [<span key="asset" data-testid="impact-rule-row">{context.assetCode(r.assetId)}</span>, context.assetName(r.assetId)] },
        { parts: context.withUnit ? [context.unitName(r.unitId)] : [], tone: 'muted' },
        { parts: [impactText(r, context.share)] },
        { parts: [<StandbyCell key="standby" rule={r} context={context} />] },
        { parts: [r.reason] },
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
