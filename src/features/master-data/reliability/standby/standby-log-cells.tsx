import { Link } from 'react-router-dom';
import type { StandbyOutcome, StandbyRecordView } from '@/api/v2/types/reliability';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { OUTCOME_LABELS } from './standby-metrics-model';

const LINK_CLASS = 'font-medium text-primary underline-offset-2 hover:underline';

/** A failed start is the measure's own subject: failed outcomes are danger, success is success (§13 rule 5). */
const OUTCOME_TONES: Readonly<Record<StandbyOutcome, StatusTone>> = {
  success: 'success',
  failed_start: 'danger',
  failed_while_running: 'danger',
};

/** A log entry's outcome as tone, glyph and word (page 47 ruling 23). */
export function OutcomeBadge({ outcome }: { outcome: StandbyOutcome }) {
  const tone = OUTCOME_TONES[outcome];
  return <StatusBadge tone={tone} icon={toneIcon(tone)}>{OUTCOME_LABELS[outcome]}</StatusBadge>;
}

/** The external reference as an identifier, or "Not recorded". */
export function ReferenceCell({ value }: { value: string | null }) {
  return value ? <span className="break-all font-mono text-xs">{value}</span> : <span className="text-muted-foreground">Not recorded</span>;
}

/** Ask 47.3: the stop the entry belongs to ("Open ↗", named "Open the stop"), or "Not linked". */
export function EntryStopCell({ record, words }: { record: StandbyRecordView; words: 'Open' | 'Open the stop' }) {
  if (!record.eventId) return <span className="text-muted-foreground">Not linked</span>;
  return (
    <Link className={LINK_CLASS} to={`/events/${record.eventId}`} aria-label={words === 'Open' ? 'Open the stop' : undefined}>
      {words}
      <ExitGlyph />
    </Link>
  );
}
