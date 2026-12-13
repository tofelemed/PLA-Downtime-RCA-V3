import { useRef, useState } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { RCA_TRIGGERS_PATH, sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { PendingPolicyVersions } from '@/features/plant-policies/pending-policy-versions';
import { SENT_FOR_APPROVAL } from '@/features/plant-policies/sent-for-approval';
import { PageBand } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { EventHubFrame } from '../event-hub-frame';
import { useEventHubEnv, type EventHubEnv } from '../use-event-hub-env';
import { useCurrentRcaPolicy } from './rca-policy-api';
import { RcaPolicyForm, type PolicyScope } from './rca-policy-form';
import { HistoryView } from './rca-policy-history';
import { InForceView } from './rca-policy-in-force';
import { VERSION_PARAM, VIEW_PARAM, viewChoice, viewOf } from './rca-policy-views';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const WHOLE_PLANT = 'Whole plant';

/** The band's words for the scope: "Whole plant" or the unit's name (never its id, never "Unknown" while units load). */
function scopeName(unitId: string | null, env: Pick<EventHubEnv, 'unitName' | 'unitsLoading'>): string {
  if (!unitId) return WHOLE_PLANT;
  return env.unitsLoading ? 'Loading units…' : env.unitName(unitId);
}

interface ScopeBandProps {
  scope: PolicyScope;
  onChange: (unitId: string | null) => void;
}

/** The object band (ruling 2): the scope select named by its options; one button below 640 px. */
function ScopeBand({ scope, onChange }: ScopeBandProps) {
  const env = useEventHubEnv();
  const options = ['', ...env.units.map((unit) => unit.id)];
  return (
    <PageBand label="RCA trigger scope" summary={scope.name}>
      <BandSelect id="rca-policy-scope" label="Applies to" value={scope.unitId ?? ''} options={options} labelOf={(id) => (id ? env.unitName(id) : WHOLE_PLANT)} onChange={(id) => onChange(id || null)} widthClass="w-56" />
    </PageBand>
  );
}

/** The URL's scope and view, the leave question of an open form, and the line shown after a save (rulings 3, 14, 15). */
function usePolicyScreen() {
  const env = useEventHubEnv();
  const { canManageRcaPolicies } = useCapabilities();
  const [params, setParams] = useLatestSearchParams();
  const unitId = params.get('unit');
  const scope: PolicyScope = { unitId, name: scopeName(unitId, env) };
  const guard = useRef<(() => Promise<boolean>) | null>(null);
  const [sent, setSent] = useState(false);
  const changeScope = async (next: string | null) => {
    if (guard.current && !(await guard.current())) return;
    const nextParams = new URLSearchParams(params);
    if (next) nextParams.set('unit', next);
    else nextParams.delete('unit');
    nextParams.delete(VERSION_PARAM);
    setSent(false);
    setParams(nextParams, { replace: true });
  };
  const saved = () => {
    setSent(true);
    setParams(unitId ? { unit: unitId } : {});
  };
  return { canWrite: canManageRcaPolicies, scope, view: viewOf(params.get(VIEW_PARAM), canManageRcaPolicies), guard, sent, changeScope, saved };
}

function RcaPolicyScreen() {
  const screen = usePolicyScreen();
  const current = useCurrentRcaPolicy(screen.scope.unitId);
  const policy = current.data;
  const status = screen.sent ? SENT_FOR_APPROVAL : null;
  return (
    <Page>
      <PageHeader eyebrow="Configuration" title={sectionNameOf(RCA_TRIGGERS_PATH)} breadcrumbs={false} />
      <MasterDataNav />
      <ScopeBand scope={screen.scope} onChange={(next) => void screen.changeScope(next)} />
      <ViewRow param={VIEW_PARAM} options={viewChoice(screen.canWrite).options} label="RCA trigger views" reset={[VERSION_PARAM]} />
      {screen.view === 'history' ? (
        <HistoryView unitId={screen.scope.unitId} />
      ) : (
        <DataState state={dataStateOf(current)} error={current.error} onRetry={() => void current.refetch()}>
          {policy && screen.view === 'new' && <RcaPolicyForm key={`${screen.scope.unitId ?? 'plant'}:${policy.id}`} current={policy} scope={screen.scope} guard={screen.guard} onSaved={screen.saved} />}
          {policy && screen.view === 'inforce' && <InForceView policy={policy} unitScoped={Boolean(screen.scope.unitId)} status={status} />}
        </DataState>
      )}
      {screen.view === 'inforce' && <PendingPolicyVersions kind="rca_policy" unitId={screen.scope.unitId} headingLevel={2} />}
    </Page>
  );
}

/**
 * Configuration › RCA library › RCA triggers (page 32; `/master-data/rca/triggers` since owner 13 Dec 2026, the old
 * `/events/rca-triggers` redirects): when an event calls for a root cause analysis (the v2 `rca_policy`, D13 / SME D17),
 * per plant or unit. Header and the library's tabs, the scope band, the views In force · New version (manager
 * approvers) · Version history in the URL. Rule-based extra triggers are "RCA trigger hint" rules in Codes & rules.
 */
export function RcaPolicyPage() {
  return (
    <EventHubFrame>
      <RcaPolicyScreen />
    </EventHubFrame>
  );
}
