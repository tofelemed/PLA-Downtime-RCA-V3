/** One contract violation in a storable form (no ajv internals). */
export interface MessageViolation {
  path: string;
  message: string;
}

/** `<path> <message>; …` of the first violations, for a quarantine detail. */
export function describeViolations(
  violations: readonly MessageViolation[],
  limit = 5,
): string {
  return violations
    .slice(0, limit)
    .map((violation) => `${violation.path} ${violation.message}`)
    .join('; ');
}
