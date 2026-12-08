import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { DurationText } from '@/features/ux-kit/duration-text';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { ToneBadge } from '../components/tone-badge';
import { secondsSince } from '../mqtt/model/mqtt-health';
import { endpointSummary } from '../model/endpoint-summary';
import { feedCellOf } from '../model/feed-status';
import { sourceTypeText } from '../model/source-types';
import { connectionPath } from '../paths';

export function ConnectionNameLink({ connection }: { connection: ConnectionView }) {
  return (
    <Link to={connectionPath(connection.id)} data-testid="connection-item" data-connection-id={connection.id} className="font-medium underline-offset-2 hover:underline">
      {connection.displayName}
    </Link>
  );
}

/** Where it points, wrapping at spaces first and inside a long token only when it must (UI review 56.2). */
export function EndpointText({ connection }: { connection: ConnectionView }) {
  return <span className="[overflow-wrap:anywhere]">{endpointSummary(connection)}</span>;
}

/** The name, with where it points as a muted line under it, at every width (UI review 56.3). */
export function NameWithEndpoint({ connection }: { connection: ConnectionView }) {
  return (
    <div className="min-w-0">
      <ConnectionNameLink connection={connection} />
      <div className="text-xs text-muted-foreground">
        <EndpointText connection={connection} />
      </div>
    </div>
  );
}

/** The Source cell; a stored PI Web API row reads that it is no longer supported, wrapped (P8 8.1a). */
export function SourceCell({ connection }: { connection: ConnectionView }) {
  return (
    <span className={connection.sourceType === 'pi_web_api' ? 'whitespace-normal' : undefined} data-testid="connection-source">
      {sourceTypeText(connection.sourceType)}
    </span>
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

/** The feed status, then the age of its last message (UI review 56.5, owner D27): "Disconnected · 18 d". */
export function FeedValue({ connection }: { connection: ConnectionView }) {
  const cell = feedCellOf(connection);
  const [now] = useState(() => Date.now());
  if (cell.kind === 'text') return <span className="text-muted-foreground">{cell.label}</span>;
  const age = secondsSince(cell.since, now);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1">
      <ToneBadge tone={cell.tone} testId="connection-feed">
        {cell.label}
      </ToneBadge>
      {age !== null && age >= 0 && <FeedAge seconds={age} />}
    </span>
  );
}

/** "· 18 d" on screen; a screen reader hears "last message 18 d ago". */
function FeedAge({ seconds }: { seconds: number }) {
  return (
    <span className="whitespace-nowrap text-xs text-muted-foreground" data-testid="connection-feed-age">
      <span aria-hidden="true">· </span>
      <span className="sr-only">last message </span>
      <DurationText seconds={seconds} />
      <span className="sr-only"> ago</span>
    </span>
  );
}
