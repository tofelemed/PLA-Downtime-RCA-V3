import { StatusBadge } from '@/features/ux-kit/status-badge';

/** A missing type or criticality (page 47 ruling 6): the absence word, never a dash. */
export function NotSet() {
  return <span className="text-muted-foreground">Not set</span>;
}

/** Classification, not state: one neutral badge (design system §13 rule 6). */
export function CriticalityBadge({ value }: { value: string }) {
  return <StatusBadge tone="neutral">{value}</StatusBadge>;
}
