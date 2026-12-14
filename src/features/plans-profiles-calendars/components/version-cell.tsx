import type { ReactNode } from 'react';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { usePeopleLine } from '../hooks/use-people-line';

/** What a version cell reads of a version (profile, rate, valuation rate, transition standard, stream). */
export interface VersionCellVersion {
  version: number;
  state: string;
  inForce?: boolean;
  createdBy?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  /** `import` for a rate stored by a rate import */
  source?: string;
}

export interface VersionCellProps {
  version: VersionCellVersion;
  /** the plant zone: the approval time reads on the plant clock */
  timezone: string;
  /** the row marker the specs read, wrapped around the cell (`rate-row` …) */
  marker?: (children: ReactNode) => ReactNode;
}

/** The version's badges: its state, or "In force" in its place from the server's mark, and "Imported" for an imported rate. */
function StateBadges({ version }: { version: VersionCellVersion }) {
  return (
    <>
      <VersionStateBadge state={version.state} inForce={version.inForce === true} />
      {version.source === 'import' && (
        <StatusBadge tone="neutral" data-testid="imported">
          Imported
        </StatusBadge>
      )}
    </>
  );
}

/**
 * One version in a table (page 53 ruling 5, X-4): "Version 2" with its state badge, or "In force" in its place from the
 * server's mark (UI review 51.4), and "Imported" (a neutral badge) for an imported rate; who drafted and approved it in
 * the cell's `title`. The stacked phone rows use it; the wide tables split it (`VersionNumberCell`, `VersionStateCell`).
 */
export function VersionCell({ version, timezone, marker }: VersionCellProps) {
  const people = usePeopleLine(version, timezone);
  const cell = (
    <span className="inline-flex flex-wrap items-center gap-1.5" title={people || undefined} data-testid="version-cell">
      <span className="whitespace-nowrap">Version {version.version}</span>
      <StateBadges version={version} />
    </span>
  );
  return <>{marker ? marker(cell) : cell}</>;
}

/** The Version column of a wide table (owner 14 Dec 2026: one value per cell): "Version 2", who drafted and approved it on hover. */
export function VersionNumberCell({ version, timezone, marker }: VersionCellProps) {
  const people = usePeopleLine(version, timezone);
  const cell = (
    <span className="whitespace-nowrap" title={people || undefined} data-testid="version-cell">
      Version {version.version}
    </span>
  );
  return <>{marker ? marker(cell) : cell}</>;
}

/** The State column of a wide table: the state badge (or "In force") and "Imported", on one row. */
export function VersionStateCell({ version }: { version: VersionCellVersion }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" data-testid="version-state-cell">
      <StateBadges version={version} />
    </span>
  );
}
