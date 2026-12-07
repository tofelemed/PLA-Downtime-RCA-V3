/**
 * The demo plant's equipment, codes and measurement points: the unit the demo feed is about, the reason / impact /
 * OEE codes its stops name and the two measurement points bound as signals. The feed itself speaks contract 1.0
 * through one gateway-profile connection (`demo-gateway-plan.ts`); legacy intake is off since P3.
 */
import { Equipment, SIM_CODE_VALUES } from '../mqtt/sim-messages';

/** The simulated equipment; its `unit` is the code of the unit the demo feed reports on. */
export const SIM_EQUIPMENT: Equipment = {
  site: 'HDPE',
  area: 'Polymer',
  line: 'Line1',
  unit: 'Extruder1',
};

/** The unit the seeder creates when the tenant has none for the simulated equipment. */
export const DEMO_UNIT = {
  code: 'unit100',
  name: 'unit100',
  description:
    'Demo unit of the MQTT publisher simulator (scripts/demo-mqtt); safe to delete',
};

export interface CodePlan {
  code: string;
  name: string;
}

/** The simulator's code values with the names a missing code is created with. */
export const SIM_CODES: {
  reason: CodePlan[];
  impact: CodePlan;
  oee: CodePlan;
} = {
  reason: [
    { code: SIM_CODE_VALUES.reasons[0], name: 'Mechanical' },
    { code: SIM_CODE_VALUES.reasons[1], name: 'Electrical' },
  ],
  impact: { code: SIM_CODE_VALUES.impact, name: 'Equipment Failure' },
  oee: { code: SIM_CODE_VALUES.oee, name: 'Unplanned Downtime' },
};

export interface SignalPlan {
  /** the measurement point (`samples[].point`) the signal is bound to */
  sourceKey: string;
  name: string;
  semanticType: 'counter' | 'state';
  canonicalUom: string | null;
}

export const SIM_SIGNALS: readonly SignalPlan[] = [
  {
    sourceKey: 'F1DPwebid-throughput',
    name: 'Demo: Extruder1 pellet totalizer',
    semanticType: 'counter',
    canonicalUom: 't',
  },
  {
    sourceKey: 'F1DPwebid-runstate',
    name: 'Demo: Extruder1 run state',
    semanticType: 'state',
    canonicalUom: null,
  },
];

export interface ConnectionBody {
  sourceType: 'mqtt';
  displayName: string;
  endpointConfig: Record<string, unknown>;
}
