import type { IngestionErrorCode, IngestionExceptionDetailView, IngestionExceptionView, ReplayRunView } from '@/api/v2/types/integrations';
import { INGESTION_ERROR_LABELS, labelOf } from '@/features/ux-kit/labels';

/** What each quarantine code means and the usual fix (ING05); the replay applies the fixed mapping. */
export const ERROR_CODE_INFO: Record<IngestionErrorCode, { label: string; suggestion: string }> = {
  unknown_unit: {
    label: 'Source not mapped to a unit',
    suggestion:
      'Bind the source element to a unit ("Bind source to a unit" below, or the connection → Discovery and mapping → Sample records → Bind element), or add a rule under Connectivity → Source mappings; for an MQTT gateway connection, add a unit alias to the connection (the code it sends → the unit code). Then replay this record. If the element is not accounted in Traverse Forge, mark it irrecoverable.',
  },
  unknown_template: {
    label: 'Unknown template',
    suggestion: "Give the template an event type in the mapping editor of the connection's Discovery and mapping tab (saved as a new mapping version), then replay this record.",
  },
  unknown_code: {
    label: 'Unknown reason / impact code',
    suggestion:
      'The event was created uncoded. Add the code to the code library (later records are coded automatically) or correct the source value, then code this event in the Event Hub; a replay re-checks the record but never changes the codes of an existing event.',
  },
  mapping_ambiguous: { label: 'Ambiguous mapping', suggestion: 'Two rules of equal precedence point at different targets: change a precedence, then replay.' },
  mapping_invalid_target: { label: 'Mapping points outside the plant', suggestion: 'Fix the rule target (unit or asset of this tenant), then replay.' },
  schema_invalid: { label: 'Record does not match the schema', suggestion: 'Correct the source or the adapter scope; replay or mark irrecoverable.' },
  unit_conflict: { label: 'Unit of measure conflict', suggestion: 'Align the signal unit with the source unit, then replay.' },
  duration_conflict: { label: 'Duration conflict', suggestion: 'Check the duration rule (unit or TimeSpan) in the mapping editor, then replay.' },
  order_conflict: { label: 'Out-of-order revision', suggestion: 'A newer revision exists; usually mark irrecoverable.' },
  no_handler: { label: 'No handler for this record kind', suggestion: 'Not processed by this release; mark irrecoverable with the reason.' },
  processing_failed: { label: 'Processing failed', suggestion: 'Retry with a replay; if it keeps failing, report the reference.' },
  unknown_signal: { label: 'Unknown signal', suggestion: 'Define the signal for this source key, then replay.' },
  // MQTT decode rejections (plan 1.8): the source object is the topic; the raw message reference is in the detail
  topic_shape: { label: 'Topic does not match the template', suggestion: 'Fix the topic template or the topic filters of the connection; the message is not replayable.' },
  not_json: { label: 'Message is not a JSON object', suggestion: "The data engineering team's gateway sent something other than a JSON object; ask them to fix it, then mark this item irrecoverable." },
  too_large: { label: 'Message too large', suggestion: 'Raise Max message size on the connection, or ask the data engineering team to trim the message at the gateway; mark irrecoverable.' },
  unsupported_version: { label: 'Unsupported message version', suggestion: 'The message declares a contract version this profile does not decode; align the profile, or ask the data engineering team to align the gateway.' },
  identity_mismatch: { label: 'Identity mismatch', suggestion: 'The ids in the message disagree with the topic (event id, gateway boot and sequence number); ask the data engineering team to align the gateway.' },
  future_timestamp: { label: 'Timestamp in the future', suggestion: 'Beyond Max future skew: ask the data engineering team to fix the gateway clock (NTP), or change the profile time settings; mark irrecoverable.' },
  stale_timestamp: { label: 'Timestamp too old', suggestion: 'Older than Max age: raise Max age on the profile if the data is wanted; the data engineering team then publishes it again.' },
  topic_not_allowed: { label: 'Topic outside the filters', suggestion: 'The broker delivered a topic the connection does not allow; narrow the broker ACL or the subscription.' },
  unmapped_value: {
    label: 'Unmapped state / reason token',
    suggestion: "The message carried a state or reason token the connection's value map does not list (no silent default). Value maps are not edited in Connectivity: ask the data engineering team to send a contract value, then replay this record or mark it irrecoverable.",
  },
  // MQTT gateway code mapping (P3 3.4): the event was stored; the row shows what the plant must fix
  unknown_equipment: {
    label: 'Equipment code not in the plant',
    suggestion: 'The stop was kept on its unit without equipment. Add an equipment alias to the connection (the code it sends → the asset code) so later stops land on the equipment.',
  },
  unknown_product: {
    label: 'Product code not in the plant',
    suggestion: 'The declared loss was stored with the product code as sent. Add the product to the plant, or a product alias to the connection (the code it sends → the product code).',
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

export interface BindTarget {
  matchKind: 'exact_path' | 'exact_id';
  matchValue: string;
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

/**
 * The identifier to bind for an unmapped record: the source path the server recorded with the exception
 * (`detail.sourcePath`, PI: the element path), else the referenced element id from the raw payload.
 */
export function bindTargetOf(exception: IngestionExceptionDetailView): BindTarget | null {
  const path = asRecord(exception.detail)?.sourcePath;
  if (typeof path === 'string' && path.trim() !== '' && path !== exception.sourceObjectId) {
    return { matchKind: 'exact_path', matchValue: path };
  }
  const provenance = asRecord(asRecord(exception.raw?.payload)?.provenance);
  const frame = asRecord(asRecord(provenance?.rawPayload)?.frame);
  const element = asRecord(frame?.PrimaryReferencedElement);
  return typeof element?.WebId === 'string' ? { matchKind: 'exact_id', matchValue: element.WebId } : null;
}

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
