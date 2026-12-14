import { useState } from 'react';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { DurationText } from '@/features/ux-kit/duration-text';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { ToneBadge } from '../components/tone-badge';
import { secondsSince } from '../mqtt/model/mqtt-health';
import { endpointPartsOf, typeTextOf } from '../model/endpoint-parts';
import { feedCellOf } from '../model/feed-status';

/** The name, plain (the whole row opens the connection); the test ids the end-to-end specs read. */
export function ConnectionName({ connection }: { connection: ConnectionView }) {
  return (
    <span data-testid="connection-item" data-connection-id={connection.id}>
      {connection.displayName}
    </span>
  );
}

export function TypeCell({ connection }: { connection: ConnectionView }) {
  return (
    <span className={connection.sourceType === 'pi_web_api' ? 'whitespace-normal' : undefined} data-testid="connection-source">
      {typeTextOf(connection)}
    </span>
  );
}

/**
 * The broker URL on one line in the wide table; in the phone row it wraps inside a long token only when it must (UI
 * review 56.2). "Not read" for a source that is not read.
 */
export function BrokerCell({ connection, wrap = false }: { connection: ConnectionView; wrap?: boolean }) {
  const broker = endpointPartsOf(connection).broker;
  if (!broker) return <span className="text-muted-foreground">Not read</span>;
  return <span className={wrap ? '[overflow-wrap:anywhere]' : 'whitespace-nowrap'}>{broker}</span>;
}

export function TopicsCell({ connection }: { connection: ConnectionView }) {
  const topics = endpointPartsOf(connection).topics;
  return <span className={topics ? 'font-mono text-xs' : 'text-muted-foreground'}>{topics ?? '—'}</span>;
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

/** The feed status as the server reports it (page 56 ruling 22). */
export function FeedBadge({ connection }: { connection: ConnectionView }) {
  const cell = feedCellOf(connection);
  if (cell.kind === 'text') return <span className="text-muted-foreground">{cell.label}</span>;
  return (
    <ToneBadge tone={cell.tone} testId="connection-feed">
      {cell.label}
    </ToneBadge>
  );
}

/**
 * How long ago the last message arrived ("18 d"; UI review 56.5, owner D27); "None" before the first one. In the phone
 * row, without its column heading, it names itself ("Last message 18 d" / "No message yet").
 */
export function LastMessageAge({ connection, named = false }: { connection: ConnectionView; named?: boolean }) {
  const cell = feedCellOf(connection);
  const [now] = useState(() => Date.now());
  const age = cell.kind === 'badge' ? secondsSince(cell.since, now) : null;
  if (age === null || age < 0) return <span className="text-muted-foreground">{named ? 'No message yet' : 'None'}</span>;
  return (
    <span className="whitespace-nowrap" data-testid="connection-feed-age">
      {named && 'Last message '}
      <DurationText seconds={age} />
      <span className="sr-only"> ago</span>
    </span>
  );
}
