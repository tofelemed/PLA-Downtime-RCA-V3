import type { RoleDelegationView } from '@/api/v2/types/role-delegations';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { resolvedActorText } from '@/features/ux-kit/labels/actor-labels';
import { roleLabel } from '@/features/ux-kit/labels/role-labels';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { recordLines } from '../model/delegation-record';
import { delegationState } from '../model/delegation-state';
import { DelegationStatusBadge } from './delegation-status';
import { RevokeButton } from './revoke-delegation';

/** What the cells need besides the row: the plant clock, names, the reader's revoke right, the width. */
export interface DelegationCellContext {
  timezone: string;
  /** from 640 px a table; below, one stacked column (page 61 ruling 7) */
  wide: boolean;
  now: number;
  mayRevoke: (d: RoleDelegationView) => boolean;
  unitName: (id: string) => string;
  personName: (id: string) => string;
  /** a site's name; undefined while the sites are not known */
  siteName: (id: string) => string | undefined;
  shortDateTime: (iso: string) => string;
}

function whereOf(d: RoleDelegationView, ctx: DelegationCellContext): string {
  if (d.scopeKind === 'unit') return ctx.unitName(d.scopeId);
  if (d.scopeKind === 'tenant') return 'Whole plant';
  // said even while the plant hides its sites: it covers the units stored on that site only
  const site = ctx.siteName(d.scopeId);
  return site ? `Site: ${site}` : 'One site';
}
const fromOf = (d: RoleDelegationView) => resolvedActorText(d.delegatorId, d.delegatorName);
const toOf = (d: RoleDelegationView) => resolvedActorText(d.delegateId, d.delegateName);
const when = (d: RoleDelegationView, ctx: DelegationCellContext) => <PlantTimeRange short from={d.validFrom} to={d.validUntil} tz={ctx.timezone} />;
const revokeOf = (d: RoleDelegationView, ctx: DelegationCellContext) => (ctx.mayRevoke(d) ? <RevokeButton delegation={d} /> : null);

/**
 * The reason (one value per cell, owner 14 Dec 2026); who recorded it and, once revoked, who revoked it, when and why
 * (Ask 61.1) on hover and for screen readers.
 */
function reasonCell(d: RoleDelegationView, ctx: DelegationCellContext) {
  const lines = recordLines(d, ctx.personName, ctx.shortDateTime);
  return (
    <span title={lines.join('\n')}>
      {d.reason}
      <span className="sr-only">{` (${lines.join('; ')})`}</span>
    </span>
  );
}

/** One delegation on a phone: role and status; the parties; where and when; the reason and record lines; Revoke…. */
function stackedColumn(ctx: DelegationCellContext): DataTableColumn<RoleDelegationView> {
  const cell = (d: RoleDelegationView) => (
    <StackedCell
      testId="delegation-stacked-row"
      lines={[
        { parts: [roleLabel(d.role)], badge: <DelegationStatusBadge state={delegationState(d, ctx.now)} />, tone: 'strong' },
        { parts: [`${fromOf(d)} → ${toOf(d)}`] },
        { parts: [whereOf(d, ctx), when(d, ctx)], keepWhole: true },
        { parts: [d.reason] },
        ...recordLines(d, ctx.personName, ctx.shortDateTime).map((line) => ({ parts: [line], tone: 'muted' as const })),
      ]}
      action={revokeOf(d, ctx)}
    />
  );
  return { id: 'delegation', header: 'Delegation', cell };
}

/**
 * The delegation list's columns (page 61 rulings 5 and 7): Role · Hands over · Delegate · Where (the unit by name) ·
 * When (the short plant range) · Reason (with the record lines) · Status · Revoke…; one stacked column below 640 px.
 */
export function delegationColumns(ctx: DelegationCellContext): DataTableColumn<RoleDelegationView>[] {
  if (!ctx.wide) return [stackedColumn(ctx)];
  return [
    { id: 'role', header: 'Role', cell: (d) => roleLabel(d.role) },
    { id: 'from', header: 'Hands over', cell: fromOf },
    { id: 'to', header: 'Delegate', cell: toOf },
    { id: 'scope', header: 'Where', cell: (d) => whereOf(d, ctx), nowrap: true },
    { id: 'when', header: 'When', nowrap: true, cell: (d) => when(d, ctx) },
    { id: 'reason', header: 'Reason', cell: (d) => reasonCell(d, ctx) },
    { id: 'status', header: 'Status', nowrap: true, cell: (d) => <DelegationStatusBadge state={delegationState(d, ctx.now)} /> },
    { id: 'actions', header: <span className="sr-only">Actions</span>, headerLabel: 'Actions', nowrap: true, cell: (d) => revokeOf(d, ctx) },
  ];
}
