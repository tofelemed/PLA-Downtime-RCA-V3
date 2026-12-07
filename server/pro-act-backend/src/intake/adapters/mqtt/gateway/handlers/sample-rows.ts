import { SampleQualityValue } from '../../../../../signals/entities/measurement-sample.entity';
import { Signal } from '../../../../../signals/entities/signal.entity';
import { sameUnit } from '../../../../../signals/measurement-value';
import type { NewSample } from '../../../../../signals/sample-store';
import { EnvelopeSample } from '../../../../envelope/canonical-envelope';
import { PointIssueKind } from '../entities/gateway-point-issue.entity';
import { payloadHash } from '../../../../envelope/envelope-validator';
import { hashPart } from '../gateway-ids';

/** What a sample row needs beyond the sample and its signal: the packet's receive time and the raw row. */
export interface SampleRowContext {
  /** the packet's receive time (`envelope.receivedAt`): staleness counts from it */
  receivedAt: Date;
  /** `MQTT_SAMPLE_STALE_DAYS` */
  staleDays: number;
  rawId: string;
  rawReceivedAt: Date;
}

export interface SampleRowResult {
  row: NewSample | null;
  issue: PointIssueKind | null;
}

/** One listed point of a batch: how many of its samples had the issue, and the unit they came in. */
export interface PointIssueTally {
  point: string;
  issue: PointIssueKind;
  deliveredUom: string | null;
  samples: number;
}

export interface BatchRows {
  rows: NewSample[];
  /** in the order the points first appear in the batch */
  issues: PointIssueTally[];
  unmapped: number;
  uomMismatch: number;
}

/** What the sample says once read against its signal: value or state, quality, the flags it adds. */
interface Reading {
  value: string | null;
  stateName: string | null;
  quality: SampleQualityValue;
  flags: string[];
  issue: PointIssueKind | null;
}

const DAY_MS = 86_400_000;
/** `measurement_samples.value` is `numeric(24,8)`: 16 integer digits */
const MAX_ABS = 1e16;

/**
 * The stored row of one batch sample (06 §3.3, §4.4) on the signal version bound to its point. No signal → nothing
 * stored, the point `unmapped`. A number in another unit than `signal.canonicalUom` (case-insensitive) is stored as
 * sent, `bad`, flagged `uom_mismatch` and listed — never converted. A PI system state is the state name, `bad`,
 * flagged `system_state`; text on a state signal is the state name (on any other signal `bad`, `non_numeric`). A
 * sample older than `staleDays` before the packet arrived is flagged `stale`, never refused. The revision is the
 * first 16 hex of the sample's own content hash: a re-sent sample is the same row, an edited value a new one.
 */
export function sampleRowOf(
  sample: EnvelopeSample,
  signal: Signal | null,
  context: SampleRowContext,
): SampleRowResult {
  if (!signal) return { row: null, issue: 'unmapped' };
  const reading = readingOf(sample, signal);
  const flags = [
    ...(sample.quality.sourceFlags ?? []),
    ...reading.flags,
    ...(isStale(sample, context) ? ['stale'] : []),
  ];
  const row: NewSample = {
    tenantId: signal.tenantId,
    signalId: signal.id,
    observedAt: new Date(sample.observedAt),
    value: reading.value,
    stateName: reading.stateName,
    stateValue: null,
    quality: reading.quality,
    qualityFlags: flags.length > 0 ? flags : null,
    rawId: context.rawId,
    rawReceivedAt: context.rawReceivedAt,
    sourceRevision: sampleRevisionOf(sample),
  };
  return { row, issue: reading.issue };
}

/** The version of `point` whose half-open effective interval holds `at` (the latest start wins); null when none. */
export function signalAt(
  versions: readonly Signal[],
  point: string,
  at: Date,
): Signal | null {
  const time = at.getTime();
  let found: Signal | null = null;
  for (const version of versions) {
    if (version.sourceKey !== point) continue;
    const from = version.effectiveFrom.getTime();
    const to = version.effectiveTo?.getTime() ?? Infinity;
    if (from > time || to <= time) continue;
    if (!found || from > found.effectiveFrom.getTime()) found = version;
  }
  return found;
}

/** Every sample of a batch on the signal version effective at its timestamp, with the listed points tallied. */
export function batchRowsOf(
  samples: readonly EnvelopeSample[],
  versions: readonly Signal[],
  context: SampleRowContext,
): BatchRows {
  const rows: NewSample[] = [];
  const issues = new Map<string, PointIssueTally>();
  for (const sample of samples) {
    const at = new Date(sample.observedAt);
    const signal = signalAt(versions, sample.signalRef, at);
    const { row, issue } = sampleRowOf(sample, signal, context);
    if (row) rows.push(row);
    if (issue) tally(issues, sample, issue);
  }
  const all = [...issues.values()];
  const count = (kind: PointIssueKind) =>
    all
      .filter((entry) => entry.issue === kind)
      .reduce((sum, entry) => sum + entry.samples, 0);
  return {
    rows,
    issues: all,
    unmapped: count('unmapped'),
    uomMismatch: count('uom_mismatch'),
  };
}

function tally(
  issues: Map<string, PointIssueTally>,
  sample: EnvelopeSample,
  issue: PointIssueKind,
): void {
  const key = `${issue}\u0000${sample.signalRef}`;
  const entry = issues.get(key);
  if (entry) {
    entry.samples += 1;
    entry.deliveredUom = sample.unit;
    return;
  }
  issues.set(key, {
    point: sample.signalRef,
    issue,
    deliveredUom: sample.unit,
    samples: 1,
  });
}

function readingOf(sample: EnvelopeSample, signal: Signal): Reading {
  const base: Reading = {
    value: null,
    stateName: null,
    quality: sample.quality.status,
    flags: [],
    issue: null,
  };
  if (sample.systemState !== undefined) {
    const flags = ['system_state'];
    return { ...base, stateName: sample.systemState, quality: 'bad', flags };
  }
  if (typeof sample.value === 'string') {
    return signal.semanticType === 'state'
      ? { ...base, stateName: sample.value }
      : { ...base, quality: 'bad', flags: ['non_numeric'] };
  }
  if (sample.value === null) {
    return { ...base, quality: 'bad', flags: ['no_value'] };
  }
  return numericReading(sample.value, sample.unit, signal, base);
}

function numericReading(
  value: number,
  unit: string | null,
  signal: Signal,
  base: Reading,
): Reading {
  if (!Number.isFinite(value) || Math.abs(value) >= MAX_ABS) {
    return { ...base, quality: 'bad', flags: ['out_of_bounds'] };
  }
  const text = String(value);
  const canonical = signal.canonicalUom;
  if (unit && canonical && !sameUnit(unit, canonical)) {
    const flags = ['uom_mismatch'];
    return {
      ...base,
      value: text,
      quality: 'bad',
      flags,
      issue: 'uom_mismatch',
    };
  }
  return { ...base, value: text };
}

function isStale(sample: EnvelopeSample, context: SampleRowContext): boolean {
  const age = context.receivedAt.getTime() - Date.parse(sample.observedAt);
  return age > context.staleDays * DAY_MS;
}

/** The first 16 hex of the hash of what the sample says (point, time, value, unit, quality, system state). */
function sampleRevisionOf(sample: EnvelopeSample): string {
  const content = {
    point: sample.signalRef,
    observedAt: sample.observedAt,
    value: sample.value,
    unit: sample.unit,
    quality: sample.quality,
    systemState: sample.systemState ?? null,
  };
  return hashPart(payloadHash(content), 16);
}
