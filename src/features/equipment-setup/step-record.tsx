import type { ReactNode } from 'react';
import type { SetupSelection, SetupStep } from './setup-steps';
import { useMqttConnectionId, useUnitPlanId } from './use-step-records';

type Render = (selection: SetupSelection) => ReactNode;

function WithConnection({ unitId, render }: { unitId: string; render: Render }) {
  return <>{render({ unitId, connectionId: useMqttConnectionId() })}</>;
}

function WithPlan({ unitId, render }: { unitId: string; render: Render }) {
  return <>{render({ unitId, planId: useUnitPlanId(unitId) })}</>;
}

export interface StepRecordProps {
  step: SetupStep;
  unitId: string;
  /** false when the role cannot open the step's page: nothing is read */
  enabled: boolean;
  children: Render;
}

/**
 * The selection a step's link and hint are built from (S5): with its record known (the plant's MQTT connection, the
 * unit's plan) the link opens that record; otherwise the list page and the step's hint, as before.
 */
export function StepRecord({ step, unitId, enabled, children }: StepRecordProps) {
  if (enabled && step.record === 'connection') return <WithConnection unitId={unitId} render={children} />;
  if (enabled && step.record === 'plan') return <WithPlan unitId={unitId} render={children} />;
  return <>{children({ unitId })}</>;
}
