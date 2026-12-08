import {
  MqttSubscriberWorld,
  recentIso,
  StopInput,
  stopEventId,
  stopKey,
  waitFor,
} from './support/mqtt-subscriber-world';

/**
 * INT-04c (integration admin persona): a whole stop lifecycle delivered in one burst — the broker
 * drains the queue of a paused subscription within milliseconds on resume — must end exactly like the
 * same messages spaced out: one production event with one revision per message. Every accepted
 * revision is normalised in order; an older revision is never skipped because a newer one exists
 * (`NormalizationService`, design §4.2 stage 13). On a contract 1.0 gateway connection since P8 8.1c.
 */
describe('MQTT subscriber: a burst-delivered lifecycle materialises every revision (INT-04c)', () => {
  const w = new MqttSubscriberWorld();
  let events: string;
  const eventRows = (objectId: string) =>
    w.rows<{ id: string; end_time: Date | null; physical_state: string }>(
      `SELECT id, end_time, physical_state FROM production_events WHERE event_id = $1`,
      [objectId],
    );
  const revisionKinds = async (eventRowId: string): Promise<string[]> =>
    (
      await w.rows<{ kind: string }>(
        `SELECT kind FROM event_revisions WHERE event_id = $1 ORDER BY revision`,
        [eventRowId],
      )
    ).map((row) => row.kind);
  const sourceObject = (objectId: string) =>
    w.rows<{ state: string; canonical_event_id: string | null }>(
      `SELECT state, canonical_event_id FROM source_objects WHERE source_object_id = $1`,
      [objectId],
    );

  /** Pauses the subscription, publishes `messages` while it is paused, resumes and waits for them all. */
  const burst = async (
    objectId: string,
    messages: StopInput[],
  ): Promise<void> => {
    const job = await w.job(events);
    await w.post(`ingestion-jobs/${job.id}/pause`).expect(200);
    await w.host.reconcile();
    expect(w.health(events)?.connected).toBe(false);
    for (const message of messages) {
      await w.publish(w.topic('downtime'), w.stopMessage(message));
    }
    await w.post(`ingestion-jobs/${job.id}/resume`).expect(200);
    await w.startSubscription(events);
    await waitFor(
      async () => (await w.rawOutcomes(objectId)).length === messages.length,
      `the ${messages.length} queued messages after the resume`,
    );
    await w.relay();
  };

  beforeAll(async () => {
    await w.start();
    events = await w.createConnection('Line 1 gateway', w.gatewayConfig());
    await w.startSubscription(events);
  });

  afterAll(async () => {
    await w.stop();
  });

  it('open → close → description update → cancel in one burst: one event, four revisions, retracted', async () => {
    const eventId = stopEventId();
    const objectId = stopKey(eventId);
    const start = recentIso(40);
    const end = recentIso(20);
    const base = { eventId, start };
    await burst(objectId, [
      { ...base, revision: 1 },
      { ...base, revision: 2, end },
      {
        ...base,
        revision: 3,
        end,
        description: 'Conveyor belt tripped on overload (corrected)',
      },
      { ...base, revision: 4, end, status: 'CANCELLED' },
    ]);

    expect(await w.rawOutcomes(objectId)).toEqual([
      'accepted',
      'revision',
      'revision',
      'revision',
    ]);
    const rows = await eventRows(objectId);
    expect(rows).toHaveLength(1);
    expect(rows[0].physical_state).toBe('retracted');
    expect(rows[0].end_time?.toISOString()).toBe(end);
    expect(await revisionKinds(rows[0].id)).toEqual([
      'source',
      'source',
      'source',
      'retraction',
    ]);
    // a gateway CANCELLED is a revision of the event (06 §4.3): the event is retracted, the source object stays active
    expect(await sourceObject(objectId)).toEqual([
      { state: 'active', canonical_event_id: rows[0].id },
    ]);
    expect(await w.openExceptions(events)).toEqual([]);
  });

  it('open → close in one burst: one closed event with two revisions', async () => {
    const eventId = stopEventId();
    const objectId = stopKey(eventId);
    const start = recentIso(30);
    const end = recentIso(5);
    const base = { eventId, start };
    await burst(objectId, [
      { ...base, revision: 1 },
      { ...base, revision: 2, end },
    ]);

    expect(await w.rawOutcomes(objectId)).toEqual(['accepted', 'revision']);
    const rows = await eventRows(objectId);
    expect(rows).toHaveLength(1);
    expect(rows[0].physical_state).toBe('closed');
    expect(rows[0].end_time?.toISOString()).toBe(end);
    expect(await revisionKinds(rows[0].id)).toEqual(['source', 'source']);
    expect(await sourceObject(objectId)).toEqual([
      { state: 'active', canonical_event_id: rows[0].id },
    ]);
  });
});
