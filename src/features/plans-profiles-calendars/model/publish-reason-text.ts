/** What a calendar version view says about how it was published (owner D27, UI review 52.2). */
export interface PublishFacts {
  /** the loss accounting policy version whose day-grain approval published it (server); null when a person did */
  publishedWithPolicyVersion?: number | null;
  /** the reason given when it was published again (server); never the stored daily-calendar marker */
  publishedAgainReason?: string | null;
}

/**
 * The words after "Published by Reza" when the version was published by a loss accounting approval: " with loss
 * accounting policy version 2"; empty otherwise. Built from the server's own fields, never from a stored code.
 */
export function publishedWithText(facts: PublishFacts): string {
  const version = facts.publishedWithPolicyVersion;
  return typeof version === 'number' ? ` with loss accounting policy version ${version}` : '';
}

/** "Published again: <reason>" when a reason is stored for a re-publish; null otherwise. */
export function publishedAgainText(facts: PublishFacts): string | null {
  const reason = facts.publishedAgainReason?.trim();
  return reason ? `Published again: ${reason}` : null;
}
