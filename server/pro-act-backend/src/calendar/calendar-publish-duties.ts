import { ForbiddenException } from '@nestjs/common';

/** What the separation-of-duties check needs of the version and the caller. */
export interface PublishDutiesInput {
  version: { state: string; createdBy: string | null };
  actor: { userId: string | null; isSuperAdmin: boolean };
}

/**
 * Owner decision D24, page 52 Ask 52.3 ("Second person for both"): a calendar writer other than the drafter
 * publishes a draft calendar version, as for every other baseline input (profiles, rates, plans, valuation). An
 * authenticated SuperAdmin may publish their own draft (owner decision 2026-10-16); a version without a recorded
 * drafter (system or legacy rows) is not restricted, and re-publishing a published version is not a publication
 * of a draft, so it is not checked here.
 */
export function publishDutiesRefusal({
  version,
  actor,
}: PublishDutiesInput): ForbiddenException | null {
  if (version.state !== 'draft') return null;
  if (actor.isSuperAdmin && actor.userId) return null;
  if (!version.createdBy || version.createdBy !== actor.userId) return null;
  return new ForbiddenException({
    code: 'SEPARATION_OF_DUTIES',
    message:
      'calendar versions are published by a calendar writer other than their drafter',
  });
}

/** Throws the 403 `SEPARATION_OF_DUTIES` of `publishDutiesRefusal`, if any. */
export function assertPublishDuties(input: PublishDutiesInput): void {
  const refusal = publishDutiesRefusal(input);
  if (refusal) throw refusal;
}
