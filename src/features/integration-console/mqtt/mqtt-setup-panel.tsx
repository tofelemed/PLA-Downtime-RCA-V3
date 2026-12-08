import { useCapabilities } from '@/features/auth/use-capabilities';
import { UnitSelect } from '@/features/master-data/components/unit-select';
import { PageBand } from '@/features/ux-kit/band';
import { MqttSamplePreview } from './mqtt-sample-preview';
import { UnitReadiness } from './mqtt-unit-readiness';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

export interface MqttSetupPanelProps {
  connectionId: string;
  timezone: string;
}

/**
 * The Setup readiness tab (page 56 C21): the production unit as the tab's band (`?unitId=`), the sample validation for
 * writers, then the chosen unit's readiness cards.
 */
export function MqttSetupPanel({ connectionId, timezone }: MqttSetupPanelProps) {
  const [params, setParams] = useLatestSearchParams();
  const unitId = params.get('unitId') ?? '';
  const { canWriteIntegration } = useCapabilities();
  const setUnitId = (id: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (id) next.set('unitId', id);
      else next.delete('unitId');
      return next;
    });
  return (
    <div className="space-y-4">
      <PageBand label="Setup readiness scope" testId="setup-band">
        <UnitSelect id="mqtt-setup-unit" label="Production unit" value={unitId} onChange={setUnitId} compact triggerClassName="w-full sm:w-80" />
      </PageBand>
      {canWriteIntegration && <MqttSamplePreview connectionId={connectionId} timezone={timezone} />}
      {unitId && <UnitReadiness key={unitId} unitId={unitId} connectionId={connectionId} timezone={timezone} />}
    </div>
  );
}
