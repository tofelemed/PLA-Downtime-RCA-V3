import type { Dec } from '../actuals/decimal';
import type { LossEvent } from './loss-event.types';

/**
 * SME E6 / LA-10: one stream (a parallel train or line of the unit) running one product over
 * `[start, end)` (end null = still running) with the share of the unit's rate it provides there. The
 * loader cuts runs at stream-version boundaries, so the share is constant over a run.
 */
export interface StreamRun {
  streamId: string;
  productId: string;
  /** share of the unit's rate the stream provides, (0, 1] (decimal string) */
  share: string;
  start: Date;
  end: Date | null;
}

/**
 * F09 (7.7c): an approved stream version of the unit in force over `[from, to)` (to null = open). Time a stream is in
 * force without a run carries no capacity; the capacity ledger flags it per stream (`stream_time_without_run`).
 */
export interface StreamWindow {
  streamId: string;
  /** share of the unit's rate the stream provides, (0, 1] (decimal string) */
  share: string;
  from: Date;
  to: Date | null;
}

/**
 * SME E2: an approved, effective-dated route of the plant's material-flow map: `fromUnitId` feeds
 * `toUnitId` through an optional buffer (silo) with usable inventory and the downstream draw rate.
 */
export interface FlowRoute {
  fromUnitId: string;
  toUnitId: string;
  /** `feed`: required supply; `alternate`: another route that can keep the downstream unit fed */
  role: 'feed' | 'alternate';
  /** usable buffer inventory when no level is recorded (decimal string); null = no buffer */
  usableInventory: string | null;
  /** lowest operating level: a recorded level is usable only above it; null = 0 */
  minLevel: string | null;
  /** downstream draw from the buffer at full rate, inventory unit per hour; null = no buffer */
  drawRatePerHour: string | null;
  /** F04 (D-P7-7): the share of the downstream unit's supply this feed provides, (0, 1]; null = a required feed */
  feedShare: string | null;
  /** F05 (D-P7-7): the buffer's refill rate while supply runs, inventory unit per hour; null = not set */
  refillRatePerHour: string | null;
  from: Date;
  to: Date | null;
}

/** SME E2: a recorded buffer (silo) level of a route at an instant. */
export interface BufferLevel {
  fromUnitId: string;
  toUnitId: string;
  at: Date;
  level: string;
}

/** SME E2: what upstream propagation reads for the period's unit. */
export interface FlowInput {
  unitId: string;
  routes: readonly FlowRoute[];
  /** recorded starving events (stops, fractional downtime, slowdowns) of every unit upstream of `unitId` */
  upstreamStops: ReadonlyArray<{ unitId: string; event: LossEvent }>;
  levels: readonly BufferLevel[];
  /** a recorded level older than this at a stop's start is not used (configured inventory applies) */
  maxLevelAgeSeconds: number;
  /** upstream levels followed at most (`FLOW_MAX_DEPTH`; a longer chain is a configuration error, not a plant) */
  maxDepth: number;
  /** F05: the look-back start; the buffer simulation starts here */
  from: Date;
}

/**
 * F04 / F05 (D-P7-7): a unit's loss of supply over `[start, end)` (ms) caused by `cause` on `originUnitId`, at the
 * cause's out-fraction (1 = supply stopped; 0.4 = an upstream slowdown at 0.4). Line flags travel with it.
 */
export interface SupplyOutage {
  start: number;
  end: number;
  fraction: Dec;
  cause: LossEvent;
  originUnitId: string;
  flags?: readonly string[];
}
