import { Logger } from '@nestjs/common';
import { SourceAuthorityPolicy } from '../domain/actuals/period/period-actuals.types';
import { LATE_DATA_WINDOW_DEFAULT_DAYS } from './policy-bodies';

export { LATE_DATA_WINDOW_DEFAULT_DAYS };

const logger = new Logger('LateWindows');

/** The version that sets a unit's window: the output measurement for every product (T13b.2). */
function governsUnit(policy: SourceAuthorityPolicy | undefined): boolean {
  return policy?.measurement === 'output' && policy.productId === null;
}

/**
 * I12 (5.13b): days after a period's end within which late data still recomputes it, per unit — the
 * `lateDataWindowDays` of the unit's approved `source_authority` version in force (output, product
 * null), else {@link LATE_DATA_WINDOW_DEFAULT_DAYS} with one debug line for the sweep, never a throw (T13b.1).
 */
export function lateWindowsOf(
  policies: ReadonlyMap<string, SourceAuthorityPolicy>,
  unitIds: readonly string[],
): Map<string, number> {
  const windows = new Map<string, number>();
  const defaulted: string[] = [];
  for (const unitId of unitIds) {
    const policy = policies.get(unitId);
    if (policy && governsUnit(policy)) {
      windows.set(unitId, policy.lateDataWindowDays);
      continue;
    }
    windows.set(unitId, LATE_DATA_WINDOW_DEFAULT_DAYS);
    defaulted.push(unitId);
  }
  if (defaulted.length > 0) {
    logger.debug(
      `No approved output source authority for ${defaulted.length} unit(s); late data window ${LATE_DATA_WINDOW_DEFAULT_DAYS} days: ${defaulted.join(', ')}`,
    );
  }
  return windows;
}
