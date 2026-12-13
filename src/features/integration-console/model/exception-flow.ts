import type { IngestionErrorCode, IngestionExceptionDetailView, IngestionExceptionView, ReplayRunView } from '@/api/v2/types/integrations';
import { INGESTION_ERROR_LABELS, labelOf } from '@/features/ux-kit/labels';

/** What each rejection code means and the usual fix (ING05); Try again replays the message once the cause is fixed. */
export const ERROR_CODE_INFO: Record<IngestionErrorCode, { label: string; suggestion: string }> = {
  unknown_unit: {
    label: 'Source not mapped to a unit',
    suggestion:
      "The message names a unit code the plant does not have. Add the unit to the plant with that code, or ask the data engineering team to send the plant's unit code. Then Try again. If the unit is not accounted in Traverse Forge, dismiss it.",
  },
  unknown_template: {
    label: 'Unknown template',
    suggestion: 'Raised only by the PI and attribute mapping intake, removed in P8; dismiss it.',
  },
  unknown_code: {
    label: 'Unknown reason / cost code',
    suggestion:
      'The event was created uncoded. Add the code to the code library (later records are coded automatically) or correct the source value, then code this event in the Event Hub; a replay re-checks the record but never changes the codes of an existing event.',
  },
  mapping_ambiguous: { label: 'Ambiguous mapping', suggestion: 'Raised only by the PI and attribute mapping intake, removed in P8; dismiss it.' },
  mapping_invalid_target: { label: 'Mapping points outside the plant', suggestion: 'Raised only by the PI and attribute mapping intake, removed in P8; dismiss it.' },
  schema_invalid: { label: 'Record does not match the schema', suggestion: 'Correct the source or the adapter scope; Try again or dismiss it.' },
  unit_conflict: { label: 'Unit of measure conflict', suggestion: 'Align the signal unit with the source unit, then Try again.' },
  duration_conflict: { label: 'Duration conflict', suggestion: 'Raised only by the PI and attribute mapping intake, removed in P8; dismiss it.' },
  order_conflict: { label: 'Out-of-order revision', suggestion: 'A newer revision exists; usually dismiss it.' },
  no_handler: { label: 'No handler for this record kind', suggestion: 'Not processed by this release; dismiss it with the reason.' },
  processing_failed: { label: 'Processing failed', suggestion: 'Try again; if it keeps failing, report the reference.' },
  unknown_signal: { label: 'Unknown signal', suggestion: 'Define the signal for this source key, then Try again.' },
  // MQTT decode rejections (plan 1.8): the source object is the topic; the raw message reference is in the detail
  topic_shape: { label: 'Topic does not match the template', suggestion: 'Fix the topic template or the topic filters of the connection; the message is not replayable.' },
  not_json: { label: 'Message is not a JSON object', suggestion: "The data engineering team's gateway sent something other than a JSON object; ask them to fix it, then dismiss this message." },
  too_large: { label: 'Message too large', suggestion: 'Raise Max message size on the connection, or ask the data engineering team to trim the message at the gateway; dismiss it.' },
  unsupported_version: { label: 'Unsupported message version', suggestion: 'The message declares a contract version this profile does not decode; align the profile, or ask the data engineering team to align the gateway.' },
  identity_mismatch: { label: 'Identity mismatch', suggestion: 'The ids in the message disagree with the topic (event id, gateway boot and sequence number); ask the data engineering team to align the gateway.' },
  future_timestamp: { label: 'Timestamp in the future', suggestion: 'Beyond Max future skew: ask the data engineering team to fix the gateway clock (NTP), or change the profile time settings; dismiss it.' },
  stale_timestamp: { label: 'Timestamp too old', suggestion: 'Older than Max age: raise Max age on the profile if the data is wanted; the data engineering team then publishes it again.' },
  topic_not_allowed: { label: 'Topic outside the filters', suggestion: 'The broker delivered a topic the connection does not allow; narrow the broker ACL or the subscription.' },
  unmapped_value: {
    label: 'Unmapped state / reason token',
    suggestion: "The message carried a state or reason token the connection's value map does not list (no silent default). Value maps are not edited in Connectivity: ask the data engineering team to send a contract value, then Try again or dismiss it.",
  },
  // MQTT gateway code mapping (P3 3.4): the event was stored; the row shows what the plant must fix
  unknown_equipment: {
    label: 'Equipment code not in the plant',
    suggestion: "The stop was kept on its unit without equipment. Add the equipment to the plant with that code, or ask the data engineering team to send the plant's asset code, so later stops land on the equipment.",
  },
  unknown_product: {
    label: 'Product code not in the plant',
    suggestion: "The declared loss was stored with the product code as sent. Add the product to the plant with that code, or ask the data engineering team to send the plant's product code.",
  },
  reason_split_invalid: {
    label: 'Reason split cannot be applied',
    suggestion: 'The declared loss was stored uncoded with the split kept as sent (it mixes quantities and shares, exceeds the shortfall, or repeats a reason). Code the loss in the Event Hub, and ask the data engineering team to correct the split at the gateway.',
  },
  uom_mismatch: {
    label: 'Unit of measure differs from the production profile',
    suggestion: "The declared figures were stored unconverted and are held out of the declared ledger. Align the unit's production profile quantity unit with the gateway, or ask the data engineering team to send the profile's unit.",
  },
};

export const ERROR_CODES = Object.keys(ERROR_CODE_INFO) as IngestionErrorCode[];

/** The problem in the list's words ("Source not mapped to a unit"); an unknown code keeps its shared label. */
export const problemLabelOf = (item: Pick<IngestionExceptionView, 'errorCode'>): string => ERROR_CODE_INFO[item.errorCode]?.label ?? labelOf(INGESTION_ERROR_LABELS, item.errorCode);

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

/** What the source sent, as recorded with the exception: the frame name, element path and offending value. */
export function exceptionFacts(exception: IngestionExceptionView & Partial<Pick<IngestionExceptionDetailView, 'raw'>>): Array<{ label: string; value: string }> {
  const detail = asRecord(exception.detail);
  const provenance = asRecord(asRecord(exception.raw?.payload)?.provenance);
  const frame = asRecord(asRecord(provenance?.rawPayload)?.frame);
  const facts: Array<{ label: string; value: string }> = [];
  if (typeof frame?.Name === 'string') facts.push({ label: 'Source record', value: frame.Name });
  if (typeof detail?.sourcePath === 'string' && detail.sourcePath !== exception.sourceObjectId) facts.push({ label: 'Element path', value: detail.sourcePath });
  const delivered = detail?.delivered;
  const token = typeof delivered === 'string' ? delivered : asRecord(delivered)?.Name;
  if (typeof token === 'string') facts.push({ label: 'Delivered value', value: token });
  return facts;
}

/** One line for the quarantine list: element path and delivered value, or a dash. */
export const exceptionSummary = (exception: IngestionExceptionView): string =>
  exceptionFacts(exception).map((fact) => fact.value).join(' · ') || '—';

/** UX06 resolution: dry run (counts) → confirm → replay (run) → done; or irrecoverable with a reason. */
export type Resolution =
  | { step: 'idle' }
  | { step: 'dry-run'; runId: string }
  | { step: 'replaying'; runId: string }
  | { step: 'closed' };

export type ResolutionEvent =
  | { type: 'dry-run-started'; runId: string }
  | { type: 'replay-started'; runId: string }
  | { type: 'closed' }
  | { type: 'reset' };

export function resolutionReducer(state: Resolution, event: ResolutionEvent): Resolution {
  switch (event.type) {
    case 'dry-run-started':
      return { step: 'dry-run', runId: event.runId };
    case 'replay-started':
      return { step: 'replaying', runId: event.runId };
    case 'closed':
      return { step: 'closed' };
    case 'reset':
      return state.step === 'idle' ? state : { step: 'idle' };
  }
}

const COUNT_ORDER = ['objects', 'normalized', 'quarantined', 'unchanged', 'failed'] as const;

/** Counts of a replay run in a fixed order, as the server reported them. */
export function replayCounts(run: Pick<ReplayRunView, 'counts'> | undefined): Array<[string, number]> {
  const counts = run?.counts ?? {};
  return COUNT_ORDER.filter((key) => typeof counts[key] === 'number').map((key) => [key, counts[key] as number]);
}

/** A real replay is offered only after a completed dry run that found something to replay. */
export function canReplayAfterDryRun(run: Pick<ReplayRunView, 'state' | 'dryRun' | 'counts'> | undefined): boolean {
  return Boolean(run && run.dryRun && run.state === 'completed' && (run.counts?.objects ?? 0) > 0);
}
