import type { RevisionSelector } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { usePeriodRegime } from '../hooks/use-period-regime';
import { calculatedCheck, currentCheck, otIdentityCheck, otStatusLines, type CloseCheck } from '../model/close-checks';
import { formatRatioPercent } from '../model/display';
import { BridgeReviewPanel } from '../workflow/bridge-review-panel';
import { CloseCheckRow } from './close-check-row';
import { CodingCheck, DayCheck, DeadlineCheck, DutiesCheck, MonthCheck, UnaccountedCheck } from './close-check-rows';

export interface CloseChecksCardProps {
  view: ReconciliationView;
  shown: RevisionSelector;
  timezone: string;
}

/** The "?" of Close checks: the two coding targets and the tolerance rule, nothing else (owner 13 Dec: formula only). */
function useCloseChecksHelp(view: ReconciliationView): CardHelpContent {
  const { digits } = useNumberFormat();
  const submit = view.tolerance.submitGate?.codedRatioTarget;
  const day = view.tolerance.dayGate?.codedRatioTarget;
  const pct = (ratio: number | undefined) => (ratio === undefined ? '—' : formatRatioPercent(String(ratio), digits));
  return {
    title: 'Close checks',
    sections: [
      {
        heading: 'Rules',
        lines: [`Coded share ≥ ${pct(submit)} to submit the period, ≥ ${pct(day)} to certify the day`, '|Unaccounted| ≤ tolerance to submit (tolerance none: Unaccounted = 0)'],
      },
    ],
  };
}

function ViewCheck({ check }: { check: CloseCheck | null }) {
  if (!check) return null;
  return <CloseCheckRow tone={check.tone} label={check.label} value={check.value} testId={`close-check-${check.key}`} />;
}

/**
 * Close checks (owner P02, Accounting tab): every gate the server reports for submitting, approving and certifying, each
 * with its action — calculated, the submission still current, unaccounted against the tolerance, the OT identity and
 * feed status of a declared period, coding with Verify, the deadline, separation of duties, the month and the
 * production day of a shift with Certify. Nothing is re-computed here; a check the view does not carry stays the
 * server's refusal. The approved revision shown read-only keeps only what describes it. The bridge review follows
 * when a bridge is above the unit limit.
 */
export function CloseChecksCard({ view, shown, timezone }: CloseChecksCardProps) {
  const { isDeclared } = usePeriodRegime(view);
  const help = useCloseChecksHelp(view);
  const current = shown === 'current';
  const otStatus = isDeclared ? otStatusLines(view) : [];
  return (
    <div className="space-y-4">
      <ReportCard title="Close checks" testId="close-checks" splitHead help={help}>
        <ul className="text-sm">
          <ViewCheck check={calculatedCheck(view)} />
          <ViewCheck check={currentCheck(view)} />
          <UnaccountedCheck view={view} shown={shown} timezone={timezone} />
          <ViewCheck check={otIdentityCheck(view, isDeclared)} />
          {otStatus.length > 0 && (
            <CloseCheckRow tone="warning" testId="close-check-ot-status" label="OT feed status" value="review">
              {otStatus.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </CloseCheckRow>
          )}
          {current && <CodingCheck view={view} declared={isDeclared} />}
          {current && <DeadlineCheck view={view} timezone={timezone} />}
          {current && <DutiesCheck view={view} />}
          <MonthCheck view={view} />
          <DayCheck view={view} />
        </ul>
      </ReportCard>
      {current && <BridgeReviewPanel view={view} />}
    </div>
  );
}
