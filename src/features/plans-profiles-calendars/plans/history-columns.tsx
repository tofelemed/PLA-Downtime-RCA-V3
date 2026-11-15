import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { PlanVersionView } from '@/api/v2/types/plans';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { BASIS_SHORT_LABELS, DISTRIBUTION_LABELS, labelOf } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { isOpenVersion } from '../model/plan-form';

/** What the history's cells need. */
export interface HistoryContext {
  timezone: string;
  nameOf: (id: string | null | undefined) => string;
  /** a figure in the app's quantity digits ("672.00") */
  figure: (value: string | null) => string;
  /** version number per version id (the "Replaces" column) */
  numberOf: ReadonlyMap<string, number>;
  /** the version on screen ("Shown") and the address that opens another one */
  shown: number;
  hrefOf: (version: number) => string;
  /** any row carries an approval reason: the column shows (Ask 34.1) */
  withApprovalReason: boolean;
  /** the plan's approved version, which an open version replaces on approval (UI review 34.12) */
  inForce: number | null;
  /** every listed version has the same basis and distribution, the Version card's facts (UI review 34.14) */
  sameContent: boolean;
}

const muted = (text: string) => <span className="text-muted-foreground">{text}</span>;

/** "Quantity-based · Proportional to … · plan target 11,299.00", only the plan target while the rest is the same on every row. */
function contentOf(v: PlanVersionView, ctx: HistoryContext): ReactNode {
  const target = v.headerTarget ? [`plan target ${ctx.figure(v.headerTarget)}`] : [];
  const parts = ctx.sameContent ? target : [labelOf(BASIS_SHORT_LABELS, v.basis), labelOf(DISTRIBUTION_LABELS, v.distribution), ...target];
  return <span data-testid="history-content">{parts.length > 0 ? parts.join(' · ') : muted('No plan target')}</span>;
}

/** When and by whom; an open version "Not yet" (its badge carries the state, 34.12). */
function approvedOf(v: PlanVersionView, ctx: HistoryContext): ReactNode {
  if (!v.approvedAt) return muted(isOpenVersion(v) ? 'Not yet' : 'Not approved');
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className="whitespace-nowrap">
        <PlantTime iso={v.approvedAt} tz={ctx.timezone} short /> · {ctx.nameOf(v.approvedBy)}
      </span>
      <SelfDecisionBadge selfDecided={v.selfDecided} />
    </span>
  );
}

/** The version this one replaced; an open version names the version in force it replaces on approval (34.12). */
function replacesOf(v: PlanVersionView, ctx: HistoryContext): ReactNode {
  if (v.supersedesVersionId) return `Version ${ctx.numberOf.get(v.supersedesVersionId) ?? 'earlier'}`;
  if (isOpenVersion(v) && ctx.inForce !== null && ctx.inForce !== v.version) return `Version ${ctx.inForce} on approval`;
  return muted('None');
}

const reasonOf = (text: string | null | undefined): ReactNode => (text ? text : muted('Not stated'));

/** "Open" (the version read-only, `?version=<n>`), or "Shown" for the one on screen (Ask 34.3). */
function openOf(v: PlanVersionView, ctx: HistoryContext): ReactNode {
  if (v.version === ctx.shown) return muted('Shown');
  return (
    <Link to={ctx.hrefOf(v.version)} className="text-sm font-medium text-primary hover:underline" aria-label={`Open version ${v.version}`} onClick={(event) => event.stopPropagation()}>
      Open
    </Link>
  );
}

const versionCell = (v: PlanVersionView) => (
  <span data-testid="history-row" data-version={v.version} data-state={v.approvalState}>
    Version {v.version}
  </span>
);

/** From 640 px (page 34 ruling 14): Version · State · Content · Approved · Replaces · Change reason (· Approval reason) · Open. */
export function historyColumns(ctx: HistoryContext): DataTableColumn<PlanVersionView>[] {
  const columns: DataTableColumn<PlanVersionView>[] = [
    { id: 'version', header: 'Version', nowrap: true, cell: versionCell },
    { id: 'state', header: 'State', cell: (v) => <VersionStateBadge state={v.approvalState} /> },
    { id: 'content', header: 'Content', cell: (v) => contentOf(v, ctx) },
    { id: 'approved', header: 'Approved', cell: (v) => approvedOf(v, ctx) },
    { id: 'supersedes', header: 'Replaces', nowrap: true, cell: (v) => replacesOf(v, ctx) },
    { id: 'reason', header: 'Change reason', cell: (v) => reasonOf(v.changeReason) },
  ];
  const approval: DataTableColumn<PlanVersionView>[] = ctx.withApprovalReason ? [{ id: 'approvalReason', header: 'Approval reason', cell: (v) => reasonOf(v.approvalReason) }] : [];
  return [...columns, ...approval, { id: 'open', header: 'Open', headerLabel: 'Open', cell: (v) => openOf(v, ctx) }];
}

/**
 * Below 640 px each version is one stacked row with every fact of the wide row (X16), labels with their colons (34.12);
 * the version on screen leaves the action slot empty, as the band summary names it.
 */
export function historyStackedColumns(ctx: HistoryContext): DataTableColumn<PlanVersionView>[] {
  return [
    {
      id: 'version',
      header: 'Version',
      cell: (v) => (
        <StackedCell
          lines={[
            { parts: [versionCell(v)], badge: <VersionStateBadge state={v.approvalState} />, tone: 'strong' },
            { parts: [contentOf(v, ctx)], tone: 'muted' },
            { parts: [<span key="a">Approved: {approvedOf(v, ctx)}</span>, <span key="r">Replaces: {replacesOf(v, ctx)}</span>] },
            { parts: [<span key="c">Change reason: {reasonOf(v.changeReason)}</span>] },
            { parts: ctx.withApprovalReason ? [<span key="p">Approval reason: {reasonOf(v.approvalReason)}</span>] : [] },
          ]}
          action={v.version === ctx.shown ? null : openOf(v, ctx)}
        />
      ),
    },
  ];
}
