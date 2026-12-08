/**
 * Stop policy, measurement intake (the MQTT gateway, contract 1.0), loss accounting, source authority and finance
 * settings of the training plant (E2E_SINGLE_EXTRUDER §9–14, guide lessons 8, 9 and 21). Broker settings come from the environment, with
 * the bundled Compose broker's password listener (docker/mosquitto, read-only `proact-test` user) as the
 * default, reached from the backend container.
 */
import { BOUNDARY, TIMES } from './train-catalog';

/** Owner (DECISIONS 2026-10-18): commissioning backdate of policies that otherwise take effect now. */
export const BACKDATE_REASON =
  'Commissioning of HDPE-TRAIN before the first calculated period';

export const MICRO_STOP = {
  microStopSeconds: 60,
  tripReasonCodes: ['ELEC-TRIP'],
  notes:
    'Extruder1 micro-stop threshold 60 s; electrical trips are always availability events',
} as const;

export const STOP_ENGINE = {
  deriveFromState: true,
  autoMergeDuplicates: true,
  debounceSeconds: 5,
  restartConfirmSeconds: 10,
  duplicateToleranceSeconds: 120,
  incidentWindowSeconds: 120,
  notes: 'Extruder heartbeat policy: stops derived from unit state',
} as const;

export const TRANSITION_ALLOWANCE = {
  transitionAllowanceInPlan: 'loss',
  notes:
    'Grade changes follow market demand and are not in the plan (owner decision 20): every grade change is transition loss, split within / over standard',
} as const;

/**
 * Micro-stop and stop-engine settings are versions of one policy per unit and a backdated version must start
 * after the previous one, so the stop-engine version starts one second after the micro-stop version (both
 * before the first shift at 02:30Z).
 */
export const BACKDATE_INSTANTS = {
  microStop: TIMES.commissioningFrom,
  stopEngine: '2026-10-17T02:00:01.000Z',
  sourceAuthority: TIMES.commissioningFrom,
  /** 17 Oct 2026 06:00 Tehran: the plant-wide declared version applies from the first production day (P4 4.11a) */
  lossAccounting: TIMES.dayStart,
} as const;

/**
 * P4 4.11a: plant-wide declared loss accounting (OT declares the losses through the gateway, D-P4). No grain and no
 * accounting unit: each unit's PLA cadence row decides whether it is declared and per shift or per day.
 */
export const LOSS_ACCOUNTING = {
  lossBasis: 'declared',
  targetSource: 'declared',
  stopsCrossCheck: true,
  identityTolerance: 0.5,
  notes:
    'Losses are declared by OT per shift on the MQTT gateway; Extruder1 follows its PLA cadence',
  approvalReason:
    'Declared accounting from the first production day, as agreed with production accounting',
} as const;

/** P4 4.11a: Extruder1 per shift from the first production day, requested by sara and approved by reza. */
export const EXT1_CADENCE = {
  fromDate: TIMES.operationalDate,
  grain: 'shift',
  reason:
    'Extruder1 declares its losses per 12-hour shift from the first production day',
} as const;

export const IMPACT_RULE = {
  mode: 'full_stop',
  takeoverSeconds: 60,
  reason: 'Main drive and gearbox failure stops extrusion',
} as const;

/**
 * P4 4.11a: the MQTT gateway namespace of HDPE-TRAIN (contract 1.0, 06 §2), as P3 Task 3.11 re-saved the dev
 * connection: every message under `proact/marun/hdpe/…`, event ids from `MRN-HDPE-`, Extruder1 declares PLA.
 */
export const GATEWAY = {
  topicPrefix: 'proact/marun/hdpe',
  eventIdPrefix: 'MRN-HDPE-',
  plaUnits: ['Extruder1'],
} as const;

/** PI points of Extruder1 the gateway's measurement messages carry (06 §3.3): unit state and the tonne totaliser. */
export const STATE_POINT = 'MRN.HDPE.EXT1.YS1001.ST';
export const COUNTER_POINT = 'MRN.HDPE.EXT1.FQ1001.TOT';

export interface BrokerSettings {
  url: string;
  username: string | null;
  password: string | null;
}

/** MARUN_TRAIN_MQTT_URL / _USER / _PASSWORD; defaults: the Compose broker's password listener. */
export function brokerSettings(): BrokerSettings {
  const env = process.env;
  return {
    url: env.MARUN_TRAIN_MQTT_URL ?? 'mqtt://mqtt:1885',
    username: env.MARUN_TRAIN_MQTT_USER ?? 'proact-test',
    password: env.MARUN_TRAIN_MQTT_PASSWORD ?? 'proact-test-dev',
  };
}

export const CONNECTION_NAME = 'HDPE-TRAIN MQTT gateway';

/**
 * A `gateway` profile connection (a legacy `measurement_json` profile is refused since P3,
 * `PROFILE_KIND_SWITCHED_OFF`): subscribes to `<topicPrefix>/#` on the broker of `MARUN_TRAIN_MQTT_URL`.
 */
export function connectionBody(
  broker: BrokerSettings,
): Record<string, unknown> {
  const mqtt: Record<string, unknown> = {
    brokerUrl: broker.url,
    protocolVersion: 5,
    qos: 1,
    cleanStart: false,
    sessionExpirySeconds: 86_400,
    keepaliveSeconds: 60,
    connectTimeoutSeconds: 30,
    reconnect: { minSeconds: 1, maxSeconds: 60 },
    tls: { mode: 'system' },
    topics: [`${GATEWAY.topicPrefix}/#`],
    maxMessageBytes: 65_536,
  };
  if (broker.username) mqtt.username = broker.username;
  const body: Record<string, unknown> = {
    sourceType: 'mqtt',
    displayName: CONNECTION_NAME,
    endpointConfig: {
      mqtt,
      payloadProfile: {
        kind: 'gateway',
        schemaVersion: '1.0',
        topicPrefix: GATEWAY.topicPrefix,
        eventIdPrefix: GATEWAY.eventIdPrefix,
        monitoring: {
          plaUnits: [...GATEWAY.plaUnits],
          plaDueMinutes: 30,
          confirmDueMinutes: 120,
        },
      },
    },
  };
  if (broker.password) body.secret = broker.password;
  return body;
}

const SIGNAL_COMMON = {
  interpolation: 'step',
  maxGapSeconds: 900,
  qualityPolicy: { acceptUncertain: false },
  effectiveFrom: TIMES.commissioningFrom,
} as const;

export const SIGNALS = [
  {
    ...SIGNAL_COMMON,
    name: 'EXT1-State',
    sourceKey: STATE_POINT,
    semanticType: 'state',
    isAuthority: false,
  },
  {
    ...SIGNAL_COMMON,
    name: 'EXT1-Throughput',
    sourceKey: COUNTER_POINT,
    semanticType: 'counter',
    canonicalUom: 't',
    rateTimebase: 'h',
    resetPolicy: 'none',
    isAuthority: true,
  },
] as const;

export const STATE_MAPPING = {
  rules: [
    { match: 'RUN', state: 'running' },
    { match: 'STOP', state: 'internal_stop' },
    { match: 'CHANGEOVER', state: 'planned_stop' },
    { match: 'STARVED', state: 'starved' },
    { match: 'BLOCKED', state: 'blocked' },
  ],
  expectedIntervalSeconds: 60,
  jitterSeconds: 0,
  staleAfterIntervals: 3,
  isHeartbeat: true,
  effectiveFrom: TIMES.commissioningFrom,
  notes:
    'Extruder1 digital state: 60 s heartbeat, stale after 3 intervals (180 s)',
} as const;

export const SOURCE_AUTHORITY = {
  measurementHierarchy: {
    boundary: BOUNDARY,
    // `primary_stale` is retired (it reads as primary_missing) and the DTO refuses it
    conditions: ['primary_bad_quality', 'primary_missing'],
    entries: [
      {
        rank: 1,
        sourceClass: 'calibrated_primary',
        source: 'mqtt',
        signalSourceKey: COUNTER_POINT,
        boundary: BOUNDARY,
        boundaryAdjustment: null,
      },
    ],
  },
  notes:
    'MQTT tonne totaliser FQ1001 at the extruder outlet is the authoritative output of Extruder1',
  approvalReason:
    'One authoritative measurement at the agreed accounting boundary',
} as const;

export const VALUATION_POLICY = {
  defaultBasis: 'contribution_margin',
  timeBasisRule: 'exclusive',
  reportingCurrencies: ['USD'],
  demandRule: 'demand_constrained_only',
  defaultQualityDisposition: 'downgrade',
  manualLineHours: false,
  effectiveFrom: TIMES.octoberFrom,
  // a past instant is a commissioning backdate (owner, 18 Oct 2026): it needs a reason
  backdateReason: 'Commissioning: the plant is valued from October 2026',
  notes:
    'Contribution margin view by default; economic view charges lost contribution only while the product is sold out',
} as const;

export const DEMAND = {
  productCode: 'HD5502',
  status: 'demand_constrained',
  effectiveFrom: TIMES.octoberFrom,
  effectiveTo: TIMES.novemberFrom,
  evidence:
    'Unmet orders for HD5502 in October 2026: the grade is sold out, so unproduced tonnes are lost sales',
} as const;
