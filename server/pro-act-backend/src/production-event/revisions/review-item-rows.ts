import { EntityManager } from 'typeorm';
import { EventReviewItem, ReviewItemKind } from './event-review-item.entity';

/** The event a review item is raised on. */
export interface ReviewedEvent {
  id: string;
  tenantId?: string | null;
}

/** Opens one item of the kind on the event unless one is open already (a later check keeps it). */
export async function openOnce(
  manager: EntityManager,
  event: ReviewedEvent,
  kind: ReviewItemKind,
  sourceRevisionId: string | null,
): Promise<void> {
  const items = manager.getRepository(EventReviewItem);
  const open = await items.count({
    where: { eventId: event.id, kind, state: 'open' },
  });
  if (open > 0 || !event.tenantId) return;
  await items.save(
    items.create({
      tenantId: event.tenantId,
      eventId: event.id,
      kind,
      field: null,
      sourceRevisionId,
      codingRevisionId: null,
      state: 'open',
      createdBy: null,
      updatedBy: null,
    }),
  );
}

/** Resolves the event's open item of the kind as `accepted_source`: the problem is gone. */
export async function resolveOpen(
  manager: EntityManager,
  eventId: string,
  kind: ReviewItemKind,
): Promise<void> {
  await manager
    .getRepository(EventReviewItem)
    .update(
      { eventId, kind, state: 'open' },
      { state: 'accepted_source', resolvedAt: new Date() },
    );
}
