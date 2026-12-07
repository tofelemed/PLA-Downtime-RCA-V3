import { EntityManager } from 'typeorm';
import { ProductionEvent } from '../production-event.entity';
import { EventRevision } from './event-revision.entity';
import {
  reviewSourceCoding,
  reviewSourceFraction,
} from './source-coding-review';

const SOURCE_REVISION = {
  id: 'rev-3',
  tenantId: 'tenant-1',
} as unknown as EventRevision;

const event = (change: Partial<ProductionEvent> = {}): ProductionEvent =>
  ({
    id: 'event-1',
    reasonCodeId: 'r-omid',
    impactFraction: 0.4,
    ...change,
  }) as unknown as ProductionEvent;

/** F2 / N1: the source's disagreement with a person's coding is a review item, one open per field. */
describe('source coding review', () => {
  let items: Record<string, jest.Mock>;
  let manager: EntityManager;

  beforeEach(() => {
    items = {
      update: jest.fn().mockResolvedValue({ affected: 0 }),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn((row: unknown) => row),
      save: jest.fn((row: unknown) => Promise.resolve(row)),
    };
    manager = { getRepository: () => items } as unknown as EntityManager;
  });

  it('a different source reason opens source_reason_changed on the reason field', async () => {
    await reviewSourceCoding(manager, event(), SOURCE_REVISION, {
      reasonCodeId: 'r-mech',
      reasonToken: 'MECH-VIBRATION',
    });
    expect(items.count).toHaveBeenCalledWith({
      where: {
        eventId: 'event-1',
        kind: 'source_reason_changed',
        field: 'reason',
        state: 'open',
      },
    });
    expect(items.save).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'source_reason_changed',
        field: 'reason',
        sourceRevisionId: 'rev-3',
        state: 'open',
      }),
    );
  });

  it('the event own reason resolves only the open reason item', async () => {
    await reviewSourceCoding(manager, event(), SOURCE_REVISION, {
      reasonCodeId: 'r-omid',
      reasonToken: null,
    });
    expect(items.update).toHaveBeenCalledWith(
      {
        eventId: 'event-1',
        kind: 'source_reason_changed',
        field: 'reason',
        state: 'open',
      },
      expect.objectContaining({ state: 'accepted_source', resolvedBy: null }),
    );
    expect(items.save).not.toHaveBeenCalled();
  });

  it('a capacity loss other than the one a person kept opens an item on impactFraction (never overwritten)', async () => {
    await reviewSourceFraction(manager, event(), SOURCE_REVISION, 0.25);
    expect(items.save).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'source_reason_changed',
        field: 'impactFraction',
      }),
    );
  });

  it('one open capacity-loss item at a time; the same value again resolves it', async () => {
    items.count.mockResolvedValue(1);
    await reviewSourceFraction(manager, event(), SOURCE_REVISION, 0.25);
    expect(items.save).not.toHaveBeenCalled();
    await reviewSourceFraction(
      manager,
      event({ impactFraction: '0.40' as unknown as number }),
      SOURCE_REVISION,
      0.4,
    );
    expect(items.update).toHaveBeenCalledWith(
      expect.objectContaining({ field: 'impactFraction', state: 'open' }),
      expect.objectContaining({ state: 'accepted_source' }),
    );
  });

  it('an unstated capacity loss raises nothing', async () => {
    await reviewSourceFraction(manager, event(), SOURCE_REVISION, undefined);
    expect(items.count).not.toHaveBeenCalled();
    expect(items.update).not.toHaveBeenCalled();
  });
});
