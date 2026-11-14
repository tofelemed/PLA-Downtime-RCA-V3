import { Link } from 'react-router-dom';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { ToneBadge } from '../components/tone-badge';
import { feedCellOf } from '../model/feed-status';
import { connectionPath } from '../paths';

export function ConnectionNameLink({ connection }: { connection: ConnectionView }) {
  return (
    <Link to={connectionPath(connection.id)} data-testid="connection-item" data-connection-id={connection.id} className="font-medium underline-offset-2 hover:underline">
      {connection.displayName}
    </Link>
  );
}

/** Active is info with its glyph, Inactive the unknown (neutral) tone (design system §13 rule 5, page 56 ruling 10). */
export function ConnectionStateBadge({ active, testId = 'connection-state' }: { active: boolean; testId?: string }) {
  const tone = active ? 'info' : 'neutral';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid={testId}>
      {active ? 'Active' : 'Inactive'}
    </StatusBadge>
  );
}

export function FeedValue({ connection }: { connection: ConnectionView }) {
  const cell = feedCellOf(connection);
  if (cell.kind === 'text') return <span className="text-muted-foreground">{cell.label}</span>;
  return (
    <ToneBadge tone={cell.tone} testId="connection-feed">
      {cell.label}
    </ToneBadge>
  );
}
