import * as fc from 'fast-check';
import {
  contractSample,
  gatewayPacket,
  TOPIC,
  withPublishedAt,
} from '../../test/fixtures/mqtt/gateway';
import { gatewayDecoder } from './adapters/mqtt/gateway/gateway.decoder';
import { DecodeResult } from './adapters/mqtt/decode-result';
import { CanonicalEnvelope } from './envelope/canonical-envelope';
import {
  conflictReasonOf,
  contentHashOf,
  decideOrdering,
  IncomingVersion,
  StoredVersion,
} from './source-object-ordering';

const at = (minute: number) => new Date(Date.UTC(2026, 9, 8, 6, minute));
const version = (
  hash: string,
  minute: number,
  revision: string | null = null,
): IncomingVersion => ({ hash, observedAt: at(minute), revision });
/** A gateway delivery (its envelope carries `sourceControls.mqtt.contentHash`): revision first. */
const gateway = (
  hash: string,
  minute: number,
  revision: string | null = null,
): IncomingVersion => ({
  ...version(hash, minute, revision),
  revisionFirst: true,
});

/** Applies a delivery sequence the way IntakeService does and returns the final stored version. */
function settle(deliveries: readonly IncomingVersion[]): StoredVersion | null {
  let stored: StoredVersion | null = null;
  for (const delivery of deliveries) {
    const decision = decideOrdering(stored, delivery);
    if (decision === 'accepted' || decision === 'revision') stored = delivery;
  }
  return stored;
}

describe('decideOrdering (plan 1.5, spec §5.1 / ING01 / FND04)', () => {
  it.each([
    ['first version', null, version('a', 0), 'accepted'],
    ['same content', version('a', 0), version('a', 5), 'duplicate_content'],
    ['newer observation', version('a', 0), version('b', 5), 'revision'],
    [
      'older observation (out of order)',
      version('b', 5),
      version('a', 0),
      'stale',
    ],
    ['tie, no revisions', version('a', 0), version('b', 0), 'conflict'],
    [
      'tie, text revisions',
      version('a', 0, 'x'),
      version('b', 0, 'y'),
      'conflict',
    ],
    [
      'tie, equal numeric revisions',
      version('a', 0, '7'),
      version('b', 0, '7'),
      'conflict',
    ],
    [
      'tie, higher sequence',
      version('a', 0, '7'),
      version('b', 0, '12'),
      'revision',
    ],
    [
      'tie, lower sequence',
      version('a', 0, '12'),
      version('b', 0, '7'),
      'stale',
    ],
    // revision first for gateway envelopes (06 §4.3, P3 3.5): two numeric revisions decide, whatever the times say
    [
      'higher revision, older observation (I02)',
      version('a', 5, '3'),
      gateway('b', 0, '4'),
      'revision',
    ],
    [
      'lower revision, newer observation',
      version('a', 0, '3'),
      gateway('b', 5, '2'),
      'stale',
    ],
    [
      'same revision, different content (I01)',
      version('a', 0, '2'),
      gateway('b', 5, '2'),
      'conflict',
    ],
    [
      'same revision, same content',
      version('a', 0, '2'),
      gateway('a', 5, '2'),
      'duplicate_content',
    ],
    [
      'revisions compare as numbers, not text (9 → 10)',
      version('a', 5, '9'),
      gateway('b', 0, '10'),
      'revision',
    ],
    // time first when either revision is not a number (PI end-time revisions)
    [
      'PI end-time revisions: newer observation wins',
      version('a', 0, '2026-10-08T06:00:00.000Z'),
      version('b', 5, '2026-10-08T06:05:00.000Z'),
      'revision',
    ],
    [
      'PI end-time revisions: older observation is stale',
      version('b', 5, '2026-10-08T06:05:00.000Z'),
      version('a', 0, '2026-10-08T06:00:00.000Z'),
      'stale',
    ],
    [
      'one numeric revision, one missing: newer observation wins',
      version('a', 0, '3'),
      version('b', 5, null),
      'revision',
    ],
    [
      'one numeric revision, one text: older observation is stale',
      version('a', 5, 'x'),
      version('b', 0, '9'),
      'stale',
    ],
    // legacy kinds (no gateway content hash) keep time first: the revision only breaks a tie
    [
      'legacy: higher revision, older observation is stale',
      version('a', 5, '3'),
      version('b', 0, '4'),
      'stale',
    ],
    [
      'legacy: lower revision, newer observation wins',
      version('a', 0, '3'),
      version('b', 5, '2'),
      'revision',
    ],
    [
      'legacy: same revision, different content, newer observation wins',
      version('a', 0, '2'),
      version('b', 5, '2'),
      'revision',
    ],
  ] as const)('%s → %s', (_label, stored, incoming, expected) => {
    expect(decideOrdering(stored, incoming)).toBe(expected);
  });

  it('property: any delivery order with duplicates settles on the newest version', () => {
    const versions = fc
      .uniqueArray(fc.integer({ min: 0, max: 10_000 }), {
        minLength: 1,
        maxLength: 8,
      })
      .map((minutes) =>
        minutes.map((minute, index) => version(`h${index}`, minute)),
      );
    fc.assert(
      fc.property(
        versions.chain((list) =>
          fc.tuple(
            fc.constant(list),
            fc.shuffledSubarray(
              list.flatMap((entry) => [entry, entry]),
              { minLength: list.length * 2 },
            ),
          ),
        ),
        ([list, deliveries]) => {
          const newest = list.reduce((a, b) =>
            a.observedAt > b.observedAt ? a : b,
          );
          expect(settle(deliveries)).toEqual(newest);
        },
      ),
      { numRuns: 300 },
    );
  });
});

/** The envelope of a decoded gateway packet (throws on a decode failure). */
function decoded(result: DecodeResult): CanonicalEnvelope {
  if (!result.ok) throw new Error(`${result.code}: ${result.detail}`);
  return result.envelope;
}

describe('contentHashOf', () => {
  const envelopeOf = (payload: Record<string, unknown>) =>
    decoded(
      gatewayDecoder.decode(
        gatewayPacket(TOPIC.downtime, payload, '2026-11-04T00:00:01Z'),
      ),
    );

  it('the gateway content hash ignores published_at (a restart resend is duplicate_content, never conflict)', () => {
    const first = envelopeOf(contractSample(6));
    const resent = envelopeOf(
      withPublishedAt(contractSample(6), new Date('2026-11-04T00:00:00Z')),
    );
    expect(contentHashOf(first)).toBe(contentHashOf(resent));
    const at = (envelope: CanonicalEnvelope) => new Date(envelope.observedAt);
    expect(
      decideOrdering(
        { hash: contentHashOf(first), observedAt: at(first), revision: '3' },
        {
          hash: contentHashOf(resent),
          observedAt: at(resent),
          revision: '3',
          revisionFirst: true,
        },
      ),
    ).toBe('duplicate_content');
  });

  it('other content under the same revision hashes differently', () => {
    const corrected = envelopeOf({
      ...contractSample(6),
      end_time: '2026-11-03T12:31:03Z',
    });
    expect(contentHashOf(corrected)).not.toBe(
      contentHashOf(envelopeOf(contractSample(6))),
    );
  });

  it('without a gateway content hash the raw payload hash still counts (legacy kinds)', () => {
    const envelope = envelopeOf(contractSample(6));
    const legacy = { ...envelope, sourceControls: undefined };
    const other = {
      ...legacy,
      provenance: { ...legacy.provenance, payloadHash: 'sha256:other' },
    };
    expect(contentHashOf(legacy)).not.toBe(contentHashOf(other));
  });
});

describe('conflictReasonOf', () => {
  it('names the source revision when it is a number', () => {
    expect(conflictReasonOf('2')).toBe(
      'Same source revision 2 with different content; the stored version was kept',
    );
  });

  it.each([null, '2026-10-08T06:00:00.000Z'])(
    'keeps the time-first reason for %p',
    (revision) => {
      expect(conflictReasonOf(revision)).toBe(
        'Different content with the same observation time and no comparable source revision; the stored version was kept',
      );
    },
  );
});
