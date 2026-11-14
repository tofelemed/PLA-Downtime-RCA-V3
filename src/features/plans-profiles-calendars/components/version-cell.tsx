import type { ReactNode } from 'react';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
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

/**
 * One version in a table (page 53 ruling 5, X-4): "Version 2" with its state badge, "Imported" (a neutral badge) for
 * an imported rate and "In force" from the server's mark; who drafted and approved it in the cell's `title`.
 */
export function VersionCell({ version, timezone, marker }: VersionCellProps) {
  const people = usePeopleLine(version, timezone);
  const cell = (
    <span className="inline-flex flex-wrap items-center gap-1.5" title={people || undefined} data-testid="version-cell">
      <span className="whitespace-nowrap">Version {version.version}</span>
      <VersionStateBadge state={version.state} />
      {version.source === 'import' && (
        <StatusBadge tone="neutral" data-testid="imported">
          Imported
        </StatusBadge>
      )}
      {version.inForce === true && <InForceBadge />}
    </span>
  );
  return <>{marker ? marker(cell) : cell}</>;
}
