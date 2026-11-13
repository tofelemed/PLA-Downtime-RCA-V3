import type { MonthCloseView, PersonRef } from '@/api/v2/types/month-close';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout/section';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { signOffsHelp } from '../model/close-help';
import { CloseActions } from './close-actions';

interface SignOffProps {
  label: string;
  who: PersonRef | null;
  at: string | null;
  timezone: string;
  testId: string;
}

/** One step of the sign-off list: "Reza · 24 Nov 10:12", or "Not yet" (muted). */
function SignOff({ label, who, at, timezone, testId }: SignOffProps) {
  const pref = useCalendarPreference();
  return (
    <div className="contents" data-testid={testId} data-signed={Boolean(who)}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>
        {who ? (
          <span>{resolvedActorText(who.id, who.name)} · {formatShortDateTime(at, { timeZone: timezone, ...pref })}</span>
        ) : (
          <span className="text-muted-foreground">Not yet</span>
        )}
      </dd>
    </div>
  );
}

function SignOffList({ view }: { view: MonthCloseView }) {
  const { signOffs } = view;
  const tz = view.deadlines.timezone;
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
      <SignOff label="Quantities closed (plant management)" who={signOffs.quantitiesClosedBy} at={signOffs.quantitiesClosedAt} timezone={tz} testId="signoff-quantities" />
      {(signOffs.materialityRequired || view.policy.materialityEnabled) && (
        <SignOff label={signOffs.materialityRequired ? 'Materiality review (required)' : 'Materiality review (not required this month)'} who={signOffs.materialityReviewedBy} at={signOffs.materialityReviewedAt} timezone={tz} testId="signoff-materiality" />
      )}
      <SignOff label="Finance sign-off" who={signOffs.financeSignedOffBy} at={signOffs.financeSignedOffAt} timezone={tz} testId="signoff-finance" />
      <SignOff label="Locked" who={signOffs.lockedBy} at={signOffs.lockedAt} timezone={tz} testId="signoff-locked" />
    </dl>
  );
}

/** "Sign-offs" (page 37 ruling 12): the steps in work order, one line on corrections, then the user's steps. */
export function CloseSignOffs({ view }: { view: MonthCloseView }) {
  const closing = view.state === 'quantities_closed' || view.state === 'finance_signed_off';
  return (
    <Section framed title="Sign-offs" help={signOffsHelp(view)}>
      <div className="space-y-3">
        <SignOffList view={view} />
        {view.state === 'locked' && (
          <p className="text-sm text-muted-foreground" data-testid="locked-note">
            Locked: approved periods change only through a correction proposal, marked after close.
          </p>
        )}
        {closing && (
          <p className="text-sm text-muted-foreground" data-testid="closing-note">
            A correction can be proposed now; it is decided after the month is locked or reopened.
          </p>
        )}
        <CloseActions view={view} />
      </div>
    </Section>
  );
}
