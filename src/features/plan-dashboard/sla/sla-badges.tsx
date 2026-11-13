import { roleLabel } from '@/features/ux-kit/labels';
import { NumberText } from '@/features/ux-kit/number-text';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';

export interface SlaFlags {
  overdue: boolean;
  onHold: boolean;
  escalationLevel: number;
  escalatedTo: string | null;
  rejections: number;
  rejectionEscalated: boolean;
}

/** Overdue is a warning on every surface (owner D17, design system §13 rule 5); red is kept for a balance that blocks submission. */
const OVERDUE: StatusTone = 'warning';
const WAITING: StatusTone = 'neutral';
const ESCALATED: StatusTone = 'info';
const REJECTED: StatusTone = 'neutral';

/** "⚠ Overdue": the server's verdict that the period's current stage is past its due time. */
export function OverdueBadge() {
  return (
    <StatusBadge tone={OVERDUE} icon={toneIcon(OVERDUE)} data-testid="sla-overdue">
      Overdue
    </StatusBadge>
  );
}

export interface SlaBadgesProps {
  sla: SlaFlags;
  /** a grid that sets Overdue beside the due time leaves it out here */
  omitOverdue?: boolean;
  /** opt-in (page 36 ruling 7): a row whose To do badge already names the escalation leaves it out here */
  omitEscalation?: boolean;
}

const anyBadge = ({ sla, omitOverdue, omitEscalation }: Required<SlaBadgesProps>) =>
  (!omitOverdue && sla.overdue) || sla.onHold || (!omitEscalation && sla.escalationLevel > 0) || sla.rejectionEscalated;

/**
 * Overdue, waiting, escalation and repeated rejection as badges — all server verdicts. Overdue is a warning (owner
 * D17); escalation says who acts now (information, not an alarm). Each badge takes the glyph of its tone (page 9
 * ruling 14; neutral badges have none). Nothing is rendered when no badge applies (UI review X19); a grid that sets
 * Overdue beside the due time passes `omitOverdue`; a row that names the escalation elsewhere passes `omitEscalation`.
 */
export function SlaBadges({ sla, omitOverdue = false, omitEscalation = false }: SlaBadgesProps) {
  if (!anyBadge({ sla, omitOverdue, omitEscalation })) return null;
  return (
    <span className="inline-flex flex-wrap gap-1" data-testid="sla-badges">
      {!omitOverdue && sla.overdue && <OverdueBadge />}
      {sla.onHold && (
        <StatusBadge tone={WAITING} icon={toneIcon(WAITING)} data-testid="sla-waiting">
          Waiting for data
        </StatusBadge>
      )}
      {!omitEscalation && sla.escalationLevel > 0 && (
        <StatusBadge tone={ESCALATED} icon={toneIcon(ESCALATED)} data-testid="sla-escalated" data-level={sla.escalationLevel}>
          Escalated to {roleLabel(sla.escalatedTo)}
        </StatusBadge>
      )}
      {sla.rejectionEscalated && (
        <StatusBadge tone={REJECTED} icon={toneIcon(REJECTED)} data-testid="sla-rejections">
          Rejected <NumberText value={sla.rejections} />×
        </StatusBadge>
      )}
    </span>
  );
}
