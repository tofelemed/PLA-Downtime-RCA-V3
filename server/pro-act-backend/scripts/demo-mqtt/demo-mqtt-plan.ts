/**
 * The demo plant's equipment and codes: the unit the demo feed is about and the reason and impact codes its stops
 * name. The feed itself is one gateway-profile connection (`demo-gateway-plan.ts`); legacy intake is off since P3,
 * and no measurement points are bound as signals since the `measurement` topic was removed (12 Dec 2026).
 */

/** Where a piece of demo equipment sits in the plant hierarchy. */
export interface Equipment {
  site: string;
  area: string;
  line: string;
  unit: string;
}

/** The reason and impact codes the demo stops name (kept from the contract-v1 simulator removed in P8 8.1c). */
const DEMO_CODE_VALUES = {
  reasons: ['MECH-01', 'ELEC-01'],
  impact: 'IC001',
} as const;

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
} = {
  reason: [
    { code: DEMO_CODE_VALUES.reasons[0], name: 'Mechanical' },
    { code: DEMO_CODE_VALUES.reasons[1], name: 'Electrical' },
  ],
  impact: { code: DEMO_CODE_VALUES.impact, name: 'Equipment Failure' },
};

export interface ConnectionBody {
  sourceType: 'mqtt';
  displayName: string;
  endpointConfig: Record<string, unknown>;
}
