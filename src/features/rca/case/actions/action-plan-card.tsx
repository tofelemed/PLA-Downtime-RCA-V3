import type { RcaActionView } from '@/api/v2/types/rca';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { USD_DIGITS } from '@/features/ux-kit/format/money-format';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { Quantity } from '@/features/ux-kit/quantity';
import { methodText } from '../../model/absence-words';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { Absent, FactRows, type Fact } from './fact-rows';

const dayOr = (value: string | null, day: (iso: string) => string, absent: string) => (value ? day(value) : <Absent>{absent}</Absent>);

/** Who cancelled it and when, then why, as recorded (F-9); nothing unless the action is cancelled. */
function cancelFacts(action: RcaActionView, nameOf: (id: string) => string, dateTime: (iso: string) => string): Fact[] {
  if (action.status !== 'cancelled') return [];
  const by = [action.cancelledBy ? nameOf(action.cancelledBy) : null, action.cancelledAt ? dateTime(action.cancelledAt) : null].filter(Boolean).join(', ');
  return [
    { label: 'Cancelled', value: by || <Absent>Not recorded</Absent>, testId: 'action-cancelled-by' },
    { label: 'Reason', value: action.cancelReason ?? <Absent>No reason was recorded</Absent>, testId: 'action-cancel-reason' },
  ];
}

/**
 * The plan of one action (P03 D9): due day, verifier and method (CA4), the verification window, the recommendation it
 * implements, the claim (money roles), and the cancel record. Absence in words.
 */
export function ActionPlanCard({ action }: { action: RcaActionView }) {
  const { rca } = useCaseWorkspace();
  const users = useUserNames([action.verifierId, action.cancelledBy]);
  const { shortDay, shortDateTime } = useRcaFormat();
  const { canViewMoney } = useCapabilities();
  const recommendation = action.recommendationId ? (rca.recommendations.find((rec) => rec.id === action.recommendationId)?.title ?? 'A removed recommendation') : null;
  const claim = canViewMoney ? action.claimedAvoidedLoss : null;
  const facts: Fact[] = [
    ...(action.description ? [{ label: 'Description', value: <span className="whitespace-pre-wrap">{action.description}</span> }] : []),
    { label: 'Due', value: dayOr(action.dueDate, shortDay, 'No due date') },
    { label: 'Verifier', value: action.verifierId ? users.nameOf(action.verifierId) : <Absent>Not named</Absent>, testId: 'action-verifier' },
    { label: 'Method', value: action.verificationMethod?.trim() ? methodText(action.verificationMethod) : <Absent>Not stated</Absent>, testId: 'action-method' },
    { label: 'Verify from', value: dayOr(action.verificationWindowStart, shortDay, 'Not planned') },
    { label: 'Verify until', value: dayOr(action.verificationWindowEnd, shortDay, 'Not planned') },
    { label: 'Implements', value: recommendation ?? <Absent>No recommendation</Absent>, testId: 'action-recommendation' },
    ...(claim ? [{ label: 'Claimed avoided loss', value: <Quantity value={claim.amount} uom={claim.currency} fractionDigits={USD_DIGITS} /> }] : []),
    ...cancelFacts(action, users.nameOf, shortDateTime),
  ];
  return (
    <Section framed title="Plan" headingLevel={2} attributes={{ 'data-testid': 'action-plan' }}>
      <FactRows facts={facts} testId="action-meta" />
    </Section>
  );
}
