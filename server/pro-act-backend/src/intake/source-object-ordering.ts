import { CanonicalEnvelope } from './envelope/canonical-envelope';
import { payloadHash } from './envelope/envelope-validator';

/** The version a source object currently holds (from `source_objects`). */
export interface StoredVersion {
  hash: string;
  observedAt: Date;
  revision: string | null;
}

/**
 * The version a new delivery carries; `revisionFirst` for a gateway envelope (it carries
 * `sourceControls.mqtt.contentHash`, 06 §4.3), whose numeric `event_revision` decides the order.
 */
export type IncomingVersion = StoredVersion & { revisionFirst?: boolean };

/**
 * What intake does with a delivery of a known message-id-new record (spec §5.1, ING01, FND04):
 * - `accepted`          first version of the source object
 * - `duplicate_content` same content as the stored version (redelivery under a new message id)
 * - `revision`          provably newer: becomes the latest version
 * - `stale`             provably older (out of order): kept raw, never overwrites
 * - `conflict`          different content and the order cannot be proven: quarantined, never overwrites
 */
export type OrderingDecision =
  | 'accepted'
  | 'duplicate_content'
  | 'revision'
  | 'stale'
  | 'conflict';

const NUMERIC_REVISION = /^\d+$/;

/**
 * Revision first for gateway envelopes (06 §4.3, P3 3.5): when both versions carry a numeric source revision, the
 * revision decides — higher → `revision`, lower → `stale`, equal → `duplicate_content` for the same content, else
 * `conflict` — and the observation time is never consulted (I01, I02). Every other delivery (PI end-time revisions,
 * the legacy MQTT kinds, or a gateway version without a numeric revision) keeps time first: the observation time
 * decides and a numeric revision breaks a tie; equal times with no comparable revision are a conflict.
 */
export function decideOrdering(
  stored: StoredVersion | null,
  incoming: IncomingVersion,
): OrderingDecision {
  if (!stored) return 'accepted';
  if (incoming.revisionFirst) {
    const byRevision = compareSourceRevisions(
      stored.revision,
      incoming.revision,
    );
    if (byRevision !== null && byRevision !== 0) {
      return byRevision > 0 ? 'revision' : 'stale';
    }
    if (stored.hash === incoming.hash) return 'duplicate_content';
    if (byRevision === 0) return 'conflict';
    return byTimeThenRevision(stored, incoming);
  }
  if (stored.hash === incoming.hash) return 'duplicate_content';
  return byTimeThenRevision(stored, incoming);
}

/** Time first; on a tie a numeric revision decides; equal times with no comparable revision are a conflict. */
function byTimeThenRevision(
  stored: StoredVersion,
  incoming: StoredVersion,
): OrderingDecision {
  const byTime = incoming.observedAt.getTime() - stored.observedAt.getTime();
  if (byTime !== 0) return byTime > 0 ? 'revision' : 'stale';
  const byRevision = compareSourceRevisions(stored.revision, incoming.revision);
  if (byRevision === null || byRevision === 0) return 'conflict';
  return byRevision > 0 ? 'revision' : 'stale';
}

/** The `order_conflict` reason intake records: the revision rule's when the revision is a number, else the time rule's. */
export function conflictReasonOf(sourceRevision: string | null): string {
  return sourceRevision !== null && NUMERIC_REVISION.test(sourceRevision)
    ? `Same source revision ${sourceRevision} with different content; the stored version was kept`
    : 'Different content with the same observation time and no comparable source revision; the stored version was kept';
}

/**
 * The sign of incoming − stored for two numeric source revisions (1, 0 or −1); null when they are not comparable.
 * The one revision rule of intake: the event-level guard (`decideEventRevision`, P3 3.3b) uses it too.
 */
export function compareSourceRevisions(
  stored: string | null,
  incoming: string | null,
): number | null {
  if (stored === null || incoming === null) return null;
  if (!NUMERIC_REVISION.test(stored) || !NUMERIC_REVISION.test(incoming)) {
    return null;
  }
  const difference = BigInt(incoming) - BigInt(stored);
  return difference === 0n ? 0 : difference > 0n ? 1 : -1;
}

/**
 * Hash of the business content of an envelope: everything except delivery fields (message id, receive
 * and observation times, provenance), so the same content delivered twice hashes equally. A gateway envelope
 * contributes its content hash (every field except `published_at`, 06 §4.3) in place of the raw payload hash, so a
 * restart resend whose message id has left `raw_identities` is still `duplicate_content`, never `conflict`.
 */
export function contentHashOf(envelope: CanonicalEnvelope): string {
  return payloadHash({
    kind: envelope.kind,
    operation: envelope.operation,
    sourceRevision: envelope.sourceRevision ?? null,
    startTime: envelope.startTime ?? null,
    endTime: envelope.endTime ?? null,
    location: envelope.location,
    values: envelope.values ?? null,
    quality: envelope.quality,
    retraction: envelope.retraction ?? null,
    rawPayloadHash:
      envelope.sourceControls?.mqtt?.contentHash ??
      envelope.provenance.payloadHash,
  });
}
