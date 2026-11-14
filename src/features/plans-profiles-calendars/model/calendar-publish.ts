export const SAVE_FIRST = 'Save the draft first: publishing uses the stored draft.';
export const DRAFTER_REASON = 'You drafted this version: another calendar writer publishes it (separation of duties).';

export interface PublishBlockInput {
  /** unsaved edits: publishing uses the stored draft */
  dirty: boolean;
  /** the signed-in user drafted the version (`createdBy`) */
  isDrafter: boolean;
  isSuperAdmin: boolean;
}

/**
 * Why "Publish…" is unavailable (page 52 ruling 21): unsaved edits first, then the drafter, SuperAdmin excepted (Ask 52.3;
 * the server refuses the drafter too, 403 `SEPARATION_OF_DUTIES`); null when it can publish.
 */
export function publishBlockedReason(input: PublishBlockInput): string | null {
  if (input.dirty) return SAVE_FIRST;
  if (input.isDrafter && !input.isSuperAdmin) return DRAFTER_REASON;
  return null;
}
