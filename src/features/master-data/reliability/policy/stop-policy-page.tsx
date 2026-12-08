import { useMicroStopPolicy } from '@/api/v2/queries/reliability-policies';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PendingPolicyVersions } from '@/features/plant-policies/pending-policy-versions';
import { isPolicyNotApproved } from '@/features/ux-kit/errors/policy-not-approved';
import { MasterDataLayout } from '../../components/master-data-layout';
import { UnitBandField } from '../../components/unit-band-field';
import { useReliabilityFormat } from '../shared/use-reliability-format';
import { MicroStopSection } from './micro-stop-section';
import { PolicyVersionStrip } from './policy-version-strip';
import { StopEngineSection } from './stop-engine-section';
import { TransitionAllowanceControl } from './transition-allowance-control';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * `/master-data/stop-policy`: the plant's or a unit's loss-accounting policy settings that are written as new policy
 * versions a second person approves (C02) — stop-engine settings, micro-stop thresholds and trip reasons (SME D6) and the grade-change allowance
 * (engine 2.5.6). Page 51: the band holds the scope, the strip states the version in force once, three framed cards
 * with one help each; manager approvers send a new version from a card, the pending versions of the scope wait under the
 * strip for a second approver, every analysis role reads (Ask 51.2).
 */
export function StopPolicyPage() {
  const { canWriteOeePolicy, canViewAnalysis } = useCapabilities();
  const format = useReliabilityFormat();
  const [params, setParams] = useLatestSearchParams();
  const unitId = params.get('unitId') ?? '';
  const choose = (next: string) => setParams(next ? { unitId: next } : {}, { replace: true });
  // owner N4, each fact once: with no approved OEE rules the strip says "not configured" once and the cards stay away
  const notConfigured = isPolicyNotApproved(useMicroStopPolicy(unitId).error);
  return (
    <MasterDataLayout title="Stop and plan policy" eyebrow="Configuration" alsoAllowed={canWriteOeePolicy || canViewAnalysis}>
      <UnitBandField bandLabel="Policy scope" label="Applies to" allLabel="Whole plant" value={unitId} onChange={choose} testId="policy-band" />
      <PolicyVersionStrip key={`strip-${unitId}`} unitId={unitId} format={format} canWrite={canWriteOeePolicy} />
      <PendingPolicyVersions kind="oee_policy" unitId={unitId || null} headingLevel={2} />
      {!notConfigured && (
        <>
          <StopEngineSection key={unitId} unitId={unitId} canWrite={canWriteOeePolicy} format={format} />
          <MicroStopSection key={`micro-${unitId}`} unitId={unitId} canWrite={canWriteOeePolicy} format={format} />
          <TransitionAllowanceControl key={`allowance-${unitId}`} unitId={unitId} canWrite={canWriteOeePolicy} format={format} />
        </>
      )}
    </MasterDataLayout>
  );
}
