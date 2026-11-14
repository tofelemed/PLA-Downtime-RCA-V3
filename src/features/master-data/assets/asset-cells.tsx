import { StatusBadge } from '@/features/ux-kit/status-badge';

/** Classification, not state: one neutral badge (design system §13 rule 6). */
export function CriticalityBadge({ value }: { value: string }) {
  return <StatusBadge tone="neutral">{value}</StatusBadge>;
}
