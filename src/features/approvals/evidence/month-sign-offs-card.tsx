import type { MonthCloseView, PersonRef } from '@/api/v2/types/month-close';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';

interface SignOffRow {
  key: string;
  label: string;
  who: PersonRef | null;
  at: string | null;
}

/** The close steps in work order; the materiality review only where the policy or the month asks for it. */
function rowsOf(view: MonthCloseView): SignOffRow[] {
  const s = view.signOffs;
  const materiality = s.materialityRequired || view.policy.materialityEnabled;
  return [
    { key: 'quantities', label: 'Quantities closed', who: s.quantitiesClosedBy, at: s.quantitiesClosedAt },
    ...(materiality ? [{ key: 'materiality', label: s.materialityRequired ? 'Materiality review' : 'Materiality review (not required)', who: s.materialityReviewedBy, at: s.materialityReviewedAt }] : []),
    { key: 'finance', label: 'Finance sign-off', who: s.financeSignedOffBy, at: s.financeSignedOffAt },
    { key: 'locked', label: 'Locked', who: s.lockedBy, at: s.lockedAt },
  ];
}

/**
 * "Sign-offs" on the approval page: who signed each close step and when ("Reza · 24 Nov 10:12"), or "Not yet". The
 * month close page's card also holds that user's step buttons; here the decision card holds the one step pending.
 */
export function MonthSignOffsCard({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const timeZone = view.deadlines.timezone;
  return (
    <Section framed title="Sign-offs" headingLevel={3}>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm" data-testid="approval-month-sign-offs">
        {rowsOf(view).map((row) => (
          <div key={row.key} className="contents" data-testid={`approval-signoff-${row.key}`} data-signed={Boolean(row.who)}>
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd>
              {row.who ? `${resolvedActorText(row.who.id, row.who.name)} · ${formatShortDateTime(row.at, { timeZone, ...pref })}` : <span className="text-muted-foreground">Not yet</span>}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
