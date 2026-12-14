import type { StandbyOutcome } from '@/api/v2/types/reliability';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { OUTCOME_LABELS } from './standby-metrics-model';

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

/** Ask 47.3: whether the entry belongs to a stop; a linked row opens the stop (owner 14 Dec 2026: the whole row). */
export function EntryStopCell({ eventId }: { eventId: string | null }) {
  return eventId ? <>Linked</> : <span className="text-muted-foreground">Not linked</span>;
}
