import { RecordStatusBadge } from '@/features/master-data/components/record-status-badge';

/** Active / Retired of a code, in the one record-status look (Active info with its glyph, Retired neutral; pages 43–63 C-2). */
export function CodeStatusBadge({ active }: { active: boolean }) {
  return <RecordStatusBadge retired={!active} />;
}
