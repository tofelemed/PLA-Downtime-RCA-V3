import { useState } from 'react';
import { useRoleDelegations } from '@/api/v2/queries/role-delegations';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { RoleDelegationView } from '@/api/v2/types/role-delegations';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { DataTable } from '@/features/ux-kit/data-table';
import { DataState } from '@/features/ux-kit/data-state';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { useUnitNames } from '@/features/ux-kit/labels/use-unit-names';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ActionIcon } from '@/lib/icons';
import { useSites } from '@/api/v2/queries/reference-data';
import { delegationColumns, type DelegationCellContext } from './components/delegation-columns';
import type { DelegationsShow } from './components/delegations-band';
import { DelegationsShowFilter } from './components/delegations-show-filter';
import { DelegationForm } from './delegation-form';
import { delegationsHelp } from './model/delegations-help';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/** `?show=all` (In force = no key, page 61 ruling 3). */
function useShow() {
  const [params, setParams] = useLatestSearchParams();
  const show: DelegationsShow = params.get('show') === 'all' ? 'all' : 'in_force';
  const setShow = (next: DelegationsShow) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        if (next === 'all') updated.set('show', 'all');
        else updated.delete('show');
        return updated;
      },
      { replace: true },
    );
  return [show, setShow] as const;
}

/** The cells' context: the plant clock, names of units and people, who may revoke, the width. */
function useCellContext(rows: readonly RoleDelegationView[]): DelegationCellContext {
  const { canAdministerTenant } = useCapabilities();
  const userId = useCurrentUserId();
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const units = useUnitNames();
  const people = useUserNames(rows.flatMap((d) => [d.createdBy, d.revokedBy]));
  const [now] = useState(() => Date.now());
  const mayRevoke = (d: RoleDelegationView) => !d.revokedAt && Date.parse(d.validUntil) > now && (canAdministerTenant || d.delegatorId === userId || d.delegateId === userId);
  const sites = useSites().data?.items;
  const siteName = (id: string) => sites?.find((site) => site.id === id)?.name;
  return { timezone, siteName, wide: useMediaQuery('(min-width: 640px)', true), now, mayRevoke, unitName: units.nameOf, personName: people.nameOf, shortDateTime };
}

function DelegationsScreen({ embedded }: { embedded: boolean }) {
  const { canAdministerTenant, canDelegateApprovals, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const { timezone, source } = usePlantTimezone();
  const [show, setShow] = useShow();
  const [adding, setAdding] = useState(false);
  const list = useRoleDelegations(show);
  const ctx = useCellContext(list.rows);
  const action =
    canDelegateApprovals && userId ? (
      <Button size="sm" data-testid="delegation-new" onClick={() => setAdding(true)}>
        <ActionIcon.add aria-hidden="true" />
        New delegation
      </Button>
    ) : undefined;
  const body = (
    <div className="space-y-4" data-testid="delegations">
      <Section framed title="Delegations" filters={<DelegationsShowFilter show={show} onChange={setShow} />} actions={action} help={delegationsHelp(isSuperAdmin)}>
        <DataTable
          caption="Delegations of approval roles"
          columns={delegationColumns(ctx)}
          rows={list.rows}
          getRowKey={(d) => d.id}
          pager={list.pager}
          status={list.status}
          density="compact"
          empty={{ title: 'No delegation', text: show === 'in_force' ? 'Nobody acts as a delegate right now.' : 'No delegation was recorded in this plant.' }}
        />
      </Section>
      {/* the form converts typed plant-local times: it waits for the plant zone (1.9 review fix 10) */}
      {adding && userId && (source === 'loading' ? <DataState state="loading" /> : <DelegationForm isAdmin={canAdministerTenant} userId={userId} timezone={timezone} onDone={() => setAdding(false)} />)}
    </div>
  );
  if (embedded) return body;
  return (
    <Page width="wide">
      <PageHeader eyebrow="Administration" title="Approval delegations" breadcrumbs={false} />
      {body}
    </Page>
  );
}

/**
 * SME R1 / R6 delegates at `/delegations` (page 61; owner 14 Dec 2026): who holds an approval role for whom, until when,
 * and why — one card, its Show filter in the head after the title, its "?" (the hard rules) and New delegation at the
 * right end. Embedded as User management's Delegations tab; on its own, "Administration · Approval delegations".
 */
export function DelegationsPage({ embedded = false }: { embedded?: boolean }) {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its delegations." />;
  return <DelegationsScreen embedded={embedded} />;
}
