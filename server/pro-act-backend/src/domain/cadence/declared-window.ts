/** An approved `loss_accounting` version as the day-cadence guard reads it (P4 4.2a). */
export interface BasisVersion {
  /** a unit override beats the plant-wide version where both are in force */
  scope: 'unit' | 'tenant';
  from: Date;
  /** exclusive; null = open */
  to: Date | null;
  declared: boolean;
}

export interface BasisWindow {
  start: Date;
  /** exclusive; null = open-ended */
  end: Date | null;
}

const covers = (version: BasisVersion, at: number) =>
  version.from.getTime() <= at &&
  (version.to === null || version.to.getTime() > at);

/** The version in force at `at`: the unit override, else the plant-wide version, else none. */
function inForceAt(
  versions: readonly BasisVersion[],
  at: number,
): BasisVersion | null {
  const live = versions.filter((version) => covers(version, at));
  return (
    live.find((version) => version.scope === 'unit') ??
    live.find((version) => version.scope === 'tenant') ??
    null
  );
}

/**
 * True when every instant of `window` has an approved version in force that accounts the unit declared (decision 18,
 * A13): a day cadence needs the declared basis on every date of its range, so a gap or a computed version starting
 * inside the range fails. The window is cut at every version boundary and each piece is read at its start.
 */
export function declaredThroughout(
  versions: readonly BasisVersion[],
  window: BasisWindow,
): boolean {
  const start = window.start.getTime();
  const end = window.end?.getTime() ?? Number.POSITIVE_INFINITY;
  const cuts = new Set<number>([start]);
  for (const version of versions) {
    for (const edge of [version.from, version.to]) {
      const at = edge?.getTime();
      if (at !== undefined && at > start && at < end) cuts.add(at);
    }
  }
  return [...cuts].every((at) => inForceAt(versions, at)?.declared === true);
}
