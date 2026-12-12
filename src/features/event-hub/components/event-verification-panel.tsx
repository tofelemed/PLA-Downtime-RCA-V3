import { useMemo } from 'react';
import { useProductionEventHistory } from '@/api/v2/queries/production-events';
import { useValidateFailure, useVerifyStops } from '@/api/v2/queries/stop-verification';
import type { ProductionEventView } from '@/api/v2/types/events';
import type { VerificationOutcomeView } from '@/api/v2/types/stop-coding';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { actorText } from '@/features/ux-kit/labels/actor-labels';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { Section } from '@/features/ux-kit/page-layout';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { usePlantFormat } from '../hooks/use-plant-format';
import { verificationHelp } from '../model/event-detail-help';
import { latestCoding, type LatestCoding } from '../model/source-facts';

/** Why the server skipped the stop, in words (the codes of `POST …/verification` / `…/validate-failure`). */
const SKIP_TEXT: Readonly<Record<string, string>> = {
  NOT_CODED: 'it has neither a reason nor “investigation pending”',
  OWN_CODING: 'you entered its current coding — another supervisor verifies it',
  NOT_AUTHORIZED: 'you do not hold the role for this unit',
  NOT_VERIFIED: 'the supervisor has not verified the coding yet',
  NO_FAILURE_DETAIL: 'it has no failure detail',
  ALREADY_VERIFIED: 'it is already verified',
  ALREADY_VALIDATED: 'it is already validated',
};

const hasFailureDetail = (event: ProductionEventView) => Boolean(event.failure && Object.values(event.failure).some((value) => value !== null));

function Skipped({ outcome }: { outcome: VerificationOutcomeView | undefined }) {
  const reason = outcome?.skipped[0]?.reason;
  if (!reason) return null;
  return (
    <WarningNote lead="Not recorded:" testId="verification-skipped">
      {SKIP_TEXT[reason] ?? reason}.
    </WarningNote>
  );
}

type NameOf = (id: string) => string;

/** "Coded by Omid, 17 Oct 08:20", or "Coded from MQTT, …" when a source coded it (page 30 Ask 3). */
function codedLine(coding: LatestCoding | null, nameOf: NameOf, when: (iso: string) => string): string | null {
  if (!coding) return null;
  const who = coding.authorId ? `by ${nameOf(coding.authorId)}` : `from ${actorText({ source: coding.authorSource }, nameOf)}`;
  return `Coded ${who}, ${when(coding.createdAt)}`;
}

interface Lines {
  coded: string | null;
  coding: string;
  failure: string | null;
}

function linesOf(event: ProductionEventView, coding: LatestCoding | null, nameOf: NameOf, when: (iso: string) => string): Lines {
  const v = event.verification;
  const coded = Boolean(event.reasonCodeId) || event.investigationPending === true;
  const codingLine = v?.verifiedAt ? `Coding verified by ${actorText({ id: v.verifiedBy }, nameOf)}, ${when(v.verifiedAt)}` : coded ? 'Coding not verified yet' : 'Not coded yet';
  const failure = !hasFailureDetail(event)
    ? null
    : v?.validatedAt
      ? `Failure detail validated by ${actorText({ id: v.validatedBy }, nameOf)}, ${when(v.validatedAt)}`
      : 'Failure detail not validated by maintenance yet';
  return { coded: coded ? codedLine(coding, nameOf, when) : null, coding: codingLine, failure };
}

function useVerificationLines(event: ProductionEventView): Lines {
  const history = useProductionEventHistory(event.id);
  const coding = latestCoding(history.data?.coding ?? []);
  const { shortDateTime } = usePlantFormat();
  const v = event.verification;
  const ids = useMemo(() => [v?.verifiedBy, v?.validatedBy, coding?.authorId], [v, coding?.authorId]);
  const users = useUserNames(ids);
  return linesOf(event, coding, users.nameOf, shortDateTime);
}

/** Today's gates: verify a coded, unverified stop; validate the failure detail once the coding is verified. */
function commandsOf(event: ProductionEventView, caps: { canVerifyStops: boolean; canValidateFailures: boolean }) {
  const v = event.verification;
  const coded = Boolean(event.reasonCodeId) || event.investigationPending === true;
  const verified = Boolean(v?.verifiedAt);
  return {
    canVerify: caps.canVerifyStops && coded && !verified,
    canValidate: caps.canValidateFailures && hasFailureDetail(event) && verified && !v?.validatedAt,
  };
}

/** The supervisor's and maintenance's commands, in the card head with today's gates. */
function VerificationActions({ event, verify, validate }: { event: ProductionEventView; verify: ReturnType<typeof useVerifyStops>; validate: ReturnType<typeof useValidateFailure> }) {
  const { canVerify, canValidate } = commandsOf(event, useCapabilities());
  return (
    <>
      {canVerify && (
        <Button size="sm" variant="outline" data-testid="verify-stop" disabled={verify.isPending} onClick={() => void verify.submit({ eventIds: [event.id] }).catch(() => undefined)}>
          Verify coding
        </Button>
      )}
      {canValidate && (
        <Button size="sm" variant="outline" data-testid="validate-failure" disabled={validate.isPending} onClick={() => void validate.submit({ eventId: event.id }).catch(() => undefined)}>
          Validate failure detail
        </Button>
      )}
    </>
  );
}

/**
 * SME D13 staged verification of one stop as the report card "Coding verification" (page 30 rulings 16, 17): who coded
 * it, who verified the coding and validated the failure detail (short plant times), with the supervisor's and
 * maintenance's commands in the head. The server decides who may; a later change of the coding clears it. Recording is
 * never blocked.
 */
export function EventVerificationPanel({ event }: { event: ProductionEventView }) {
  const verify = useVerifyStops();
  const validate = useValidateFailure();
  const lines = useVerificationLines(event);
  if (event.classification.physicalType !== 'downtime' || !event.verification) return null;
  const error = verify.error ?? validate.error;
  return (
    <Section framed title="Coding verification" actions={<VerificationActions event={event} verify={verify} validate={validate} />} help={verificationHelp()}>
      <div className="space-y-2 text-sm" data-testid="event-verification">
        <Skipped outcome={verify.data ?? validate.data} />
        {error ? <FriendlyErrorAlert error={error} /> : null}
        {lines.coded && <p data-testid="verification-coded-by">{lines.coded}</p>}
        <p>{lines.coding}</p>
        {lines.failure && <p>{lines.failure}</p>}
        {event.investigationPending && (
          <p className="text-muted-foreground" data-testid="investigation-pending">
            Investigation pending — no specific reason yet.
          </p>
        )}
      </div>
    </Section>
  );
}
