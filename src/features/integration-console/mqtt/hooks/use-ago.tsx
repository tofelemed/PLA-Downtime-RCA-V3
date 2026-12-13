import type { ReactNode } from 'react';
import type { ConnectionMessageType, ConnectionView } from '@/api/v2/types/integrations';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { secondsSince } from '../model/mqtt-health';

export type Ago = (iso: string | null, none?: string) => ReactNode;

/** "28 Oct 19:40 (3 min ago)" on the plant clock, or "… ahead of the Traverse Forge clock" for a time after now. */
export function useAgo(timezone: string, now: number): Ago {
  const { shortDateTime } = useShortForms(timezone);
  return (iso, none = 'never') => {
    const seconds = secondsSince(iso, now);
    if (seconds === null) return none;
    const when = <time dateTime={iso ?? undefined}>{shortDateTime(iso)}</time>;
    if (seconds >= 0) return <>{when} (<DurationText seconds={seconds} /> ago)</>;
    return <>{when} (<DurationText seconds={-seconds} /> ahead of the Traverse Forge clock)</>;
  };
}

/** When the newest accepted message of one type arrived on this connection, or null. */
export function lastMessageAt(connection: ConnectionView, type: ConnectionMessageType): string | null {
  return connection.lastMessages?.find((entry) => entry.messageType === type)?.receivedAt ?? null;
}
