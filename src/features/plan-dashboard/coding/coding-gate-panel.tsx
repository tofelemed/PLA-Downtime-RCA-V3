import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useVerifyStops } from '@/api/v2/queries/stop-verification';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import type { CodingGateView } from '@/api/v2/types/stop-coding';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { gateVerdictTone, gateVerdictWord, gateWording } from '../model/coding-gate-text';
import { formatRatioPercent } from '../model/display';
import { codingHelp } from '../model/review-card-help';
import { periodStopsHref } from './period-stops-href';
import { verifyBlockedReason } from './verify-reason';
import { verifyOutcomeText } from './verify-outcome-text';
import { plural } from '@/features/ux-kit/format/plural';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

/** The failed rules in the plant's digits, from the server's counts (never computed here). */
export function GateIssues({ gate, view, declared }: { gate: CodingGateView; view: ReconciliationView; declared: boolean }) {
  const { number, digits } = useNumberFormat();
  const codes = new Set(gate.issues.map((i) => i.code));
  return (
    <ul className="list-disc pl-5" data-testid="coding-gate-issues">
      {declared && gate.uncoded > 0 && (
        <li data-code="LOSS_EVENT_UNCODED">
          <Link className={LINK_CLASS} to={periodStopsHref(view, 'uncoded', true)} data-testid="coding-gate-uncoded-link">
            {gateWording(true).noReason}
          </Link>
        </li>
      )}
      {!declared && codes.has('STOPS_UNCODED') && (
        <li data-code="STOPS_UNCODED">
          <Link className={LINK_CLASS} to={periodStopsHref(view, 'uncoded')} data-testid="coding-gate-uncoded-link">
            {/* the whole line is the link: a link inside a sentence would differ from its text by colour only (WCAG 1.4.1) */}
            {plural(gate.uncoded, 'stop', 'stops', number)} uncoded — neither a reason nor “investigation pending”
          </Link>
        </li>
      )}
      {codes.has('CODING_COVERAGE_LOW') && (
        <li data-code="CODING_COVERAGE_LOW">
          {declared ? 'Coded share of the shortfall' : 'Coded stop time'} {formatRatioPercent(gate.codedRatio, digits)} is below the target {formatRatioPercent(gate.target, digits)}
        </li>
      )}
    </ul>
  );
}

/**
 * SME D13: verify every coded (or investigation-pending) stop of this shift as its supervisor — after a
 * confirmation stating how many wait (E-7), with a link to the list of exactly those not-verified stops first.
 */
export function VerifyShiftButton({ view, gate, declared }: { view: ReconciliationView; gate: CodingGateView; declared: boolean }) {
  const verify = useVerifyStops();
  const { number } = useNumberFormat();
  const reasonId = useId();
  const { unit } = gateWording(declared);
  const unverified = gate.verification.unverified;
  const blocked = verifyBlockedReason(gate, number, declared);
  const outcome = verify.data;
  return (
    <div className="space-y-1">
      <ConfirmDialog
        trigger={
          <Button size="sm" variant="secondary" data-testid="verify-shift" disabled={verify.isPending || blocked !== null} aria-describedby={blocked ? reasonId : undefined}>
            {gateWording(declared).verifyButton}
          </Button>
        }
        title={declared ? 'Verify this day’s loss coding?' : `Verify ${plural(unverified, unit.one, unit.many, number)} of this shift?`}
        description="You confirm their reason or “investigation pending” as this shift’s supervisor. Stops that are uncoded, already verified or coded by you are skipped."
        confirmLabel={`Verify ${plural(unverified, unit.one, unit.many, number)}`}
        onConfirm={() => verify.submit({ periodId: view.periodId }).catch(() => undefined)}
      >
        <Link className={cn(LINK_CLASS, 'text-sm')} to={periodStopsHref(view, 'not_verified', declared)} data-testid="verify-shift-review-link">
          Review the {plural(unverified, unit.one, unit.many, number)} waiting for verification in the Event Hub
        </Link>
      </ConfirmDialog>
      <DisabledReason id={reasonId} reason={blocked} />
      {outcome && <p data-testid="verify-outcome">{verifyOutcomeText(outcome, number)}</p>}
      {verify.error ? <FriendlyErrorAlert error={verify.error} /> : null}
    </div>
  );
}

/**
 * The verdict as tone, glyph and word (ruling 21): the word alone, since the card's title names the coding (UI review 10.5).
 */
function GateVerdict({ gate }: { gate: CodingGateView }) {
  const tone = gateVerdictTone(gate);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="coding-gate-verdict">
      {gateVerdictWord(gate)}
    </StatusBadge>
  );
}

/**
 * Stop coding of the period (SME D12 / D13), the "Stop coding" card ("Production loss coding" on a declared period;
 * page 10 ruling 21): the server's submission-gate verdict as a badge — every stop with a reason or "investigation
 * pending", coded stop time against the policy target — and how many stops still wait for the supervisor's
 * verification and maintenance's validation. Verification never blocks recording. The rules are in its help. A framed
 * card (UI review X20); its target is the one "to submit", beside the day's "to certify the day" (10.6).
 */
export function CodingGatePanel({ view, declared = false }: { view: ReconciliationView; declared?: boolean }) {
  const { canVerifyStops } = useCapabilities();
  const { number, digits } = useNumberFormat();
  const gate = view.codingGate;
  if (!gate || gate.stops === 0) return null;
  const v = gate.verification;
  return (
    <Section framed title={declared ? 'Production loss coding' : 'Stop coding'} headingLevel={3} titleAside={<GateVerdict gate={gate} />} help={codingHelp(declared)}>
      <div className="space-y-2 text-sm" data-testid="coding-gate" data-passes={gate.passes} data-mode={gate.mode}>
        <p>
          {declared ? plural(gate.stops, gateWording(true).unit.one, gateWording(true).unit.many, number) : plural(gate.stops, 'stop', 'stops', number)}: {number(gate.coded)} with a reason, {number(gate.investigationPending)} investigation pending, {number(gate.uncoded)} uncoded ·{' '}
          {declared ? 'coded share of the shortfall' : 'coded stop time'} {formatRatioPercent(gate.codedRatio, digits)} (target {formatRatioPercent(gate.target, digits)}, to submit)
        </p>
        {!gate.passes && <GateIssues gate={gate} view={view} declared={declared} />}
        <p data-testid="coding-verification">
          Verified by a supervisor: {number(v.verified)} · waiting: {number(v.unverified)}
          {v.failureDetailed > 0 ? ` · failure detail validated by maintenance: ${number(v.validated)} of ${number(v.failureDetailed)}` : ''}
        </p>
        {canVerifyStops && <VerifyShiftButton view={view} gate={gate} declared={declared} />}
      </div>
    </Section>
  );
}
