import type { MonthCloseView, PersonRef } from '@/api/v2/types/month-close';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { CLOSE_STATE_LABELS } from '@/features/month-close/model/close-labels';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { MONTH_CLOSE_STATE_TONES } from '@/features/ux-kit/labels/status-tones';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { NumberText } from '@/features/ux-kit/number-text';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { cardHelpOf } from '@/features/pla-analytics/reports/report-help';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

function SignOff({ label, who, at, timezone }: { label: string; who: PersonRef | null; at: string | null; timezone: string }) {
  return (
    <li>
      <span className="font-medium">{label}:</span>{' '}
      {who ? (
        <>
          {resolvedActorText(who.id, who.name)} · <PlantTime iso={at} tz={timezone} withDate />
        </>
      ) : (
        <span className="text-muted-foreground">Not yet</span>
      )}
    </li>
  );
}

function Count({ label, value, of }: { label: string; value: number; of?: number }) {
  return (
    <li>
      <span className="font-medium">{label}:</span> <NumberText value={value} />
      {of !== undefined && (
        <>
          {' of '}
          <NumberText value={of} />
        </>
      )}
    </li>
  );
}

/**
 * Certification of the month (R3): close state as the month-close status badge (page 40 ruling 12), sign-offs and what
 * still stands between it and the lock. The counts are the month close view's (D21 coverage, ruling 25).
 */
export function MonthStatusCard({ view }: { view: MonthCloseView }) {
  const { prerequisites: p, signOffs: s } = view;
  const tz = view.deadlines.timezone;
  const tone = toneOf(MONTH_CLOSE_STATE_TONES, view.state);
  return (
    <ReportCard
      title="Certification"
      testId="statement-status"
      help={cardHelpOf(OPS_REPORT_HELP.certification)}
      attributes={{ 'data-state': view.state }}
      badge={
        <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="statement-state">
          {CLOSE_STATE_LABELS[view.state]}
        </StatusBadge>
      }
    >
      <div className="grid gap-4 text-sm md:grid-cols-2">
        <ul className="space-y-1">
          <Count label="Periods approved" value={p.approved} of={p.periods} />
          <Count label="Production days certified" value={p.certifiedDays} of={p.days} />
          <Count label="Scheduled shifts without a period" value={p.missingPeriodCount} />
          <Count label="Open change proposals" value={p.openProposalCount} />
          {p.uncoveredDayCount !== undefined && <Count label="Days without an approved plan" value={p.uncoveredDayCount} />}
        </ul>
        <ul className="space-y-1">
          <SignOff label="Quantities closed" who={s.quantitiesClosedBy} at={s.quantitiesClosedAt} timezone={tz} />
          {s.materialityRequired && <SignOff label="Materiality reviewed" who={s.materialityReviewedBy} at={s.materialityReviewedAt} timezone={tz} />}
          <SignOff label="Finance signed off" who={s.financeSignedOffBy} at={s.financeSignedOffAt} timezone={tz} />
          <SignOff label="Locked" who={s.lockedBy} at={s.lockedAt} timezone={tz} />
        </ul>
      </div>
    </ReportCard>
  );
}
