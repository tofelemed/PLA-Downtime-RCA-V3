import { useMicroStopPolicy } from '@/api/v2/queries/reliability-policies';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PendingPolicyVersions } from '@/features/plant-policies/pending-policy-versions';
import { isPolicyNotApproved } from '@/features/ux-kit/errors/policy-not-approved';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { ProductionRulesPage } from '../shared/production-rules-layout';
import { useReliabilityFormat } from '../shared/use-reliability-format';
import { MicroStopSection } from './micro-stop-section';
import { PolicyScopeField } from './policy-scope-field';
import { PolicyVersionCard } from './policy-version-card';
import { StopEngineSection } from './stop-engine-section';
import { TransitionAllowanceControl } from './transition-allowance-control';

/** Bento: the two short cards side by side, then the two longer ones (from 1024 px; stacked below). */
const GRID_CLASS = 'grid items-stretch gap-4 lg:grid-cols-2';

/**
 * `/master-data/stop-policy` (Configuration › Production rules › Stop and plan policy, owner 14 Dec 2026): the plant's or
 * a unit's policy settings written as new versions a second person approves (C02) — stop detection, micro-stop thresholds
 * and trip reasons (SME D6) and the grade-change allowance (engine 2.5.6). The scope sits top right after the tabs; the
 * pending versions of the scope wait above the cards for a second approver; every analysis role reads (Ask 51.2).
 */
export function StopPolicyPage() {
  const { canWriteOeePolicy, canViewAnalysis } = useCapabilities();
  const format = useReliabilityFormat();
  const [params, setParams] = useLatestSearchParams();
  const unitId = params.get('unitId') ?? '';
  const choose = (next: string) => setParams(next ? { unitId: next } : {}, { replace: true });
  // owner N4, each fact once: with no approved OEE rules the version card says "not configured" once and the cards stay away
  const notConfigured = isPolicyNotApproved(useMicroStopPolicy(unitId).error);
  return (
    <ProductionRulesPage alsoAllowed={canWriteOeePolicy || canViewAnalysis} actions={<PolicyScopeField value={unitId} onChange={choose} />}>
      <PendingPolicyVersions kind="oee_policy" unitId={unitId || null} headingLevel={2} />
      <div className={GRID_CLASS}>
        <PolicyVersionCard key={`version-${unitId}`} unitId={unitId} format={format} wide={notConfigured} />
        {!notConfigured && (
          <>
            <TransitionAllowanceControl key={`allowance-${unitId}`} unitId={unitId} canWrite={canWriteOeePolicy} format={format} />
            <StopEngineSection key={`engine-${unitId}`} unitId={unitId} canWrite={canWriteOeePolicy} format={format} />
            <MicroStopSection key={`micro-${unitId}`} unitId={unitId} canWrite={canWriteOeePolicy} format={format} />
          </>
        )}
      </div>
    </ProductionRulesPage>
  );
}
