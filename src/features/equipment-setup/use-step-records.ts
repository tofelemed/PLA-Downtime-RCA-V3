import { useConnections } from '@/api/v2/queries/integration-connections';
import { usePlans } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ConnectionView } from '@/api/v2/types/integrations';
import type { PlanView } from '@/api/v2/types/plans';

/** The plant's MQTT connection when there is exactly one active (with several the guide cannot tell which). */
export function onlyMqttConnection(connections: readonly ConnectionView[]): string | null {
  const mqtt = connections.filter((connection) => connection.sourceType === 'mqtt' && connection.isActive);
  return mqtt.length === 1 ? mqtt[0].id : null;
}

/** The unit's plan the first period comes from: the one with an approved version, else the newest listed. */
export function planOfUnit(plans: readonly PlanView[]): string | null {
  return (plans.find((plan) => plan.inForceVersion != null) ?? plans[0])?.id ?? null;
}

/** The id of the plant's only active MQTT connection, else null (S5). */
export function useMqttConnectionId(): string | null {
  return onlyMqttConnection(useConnections(false).items);
}

/** The id of the unit's plan (approved first), else null; nothing without a unit (S5). */
export function useUnitPlanId(unitId: string): string | null {
  const plans = usePlans(unitId || undefined);
  return unitId ? planOfUnit(flattenPages(plans.data?.pages)) : null;
}
