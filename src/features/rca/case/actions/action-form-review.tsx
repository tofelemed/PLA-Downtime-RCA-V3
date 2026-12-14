import type { RcaRecommendationItem } from '@/api/v2/types/rca';
import { useUserNames } from '@/features/ux-kit/labels';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { RCA_ACTION_TYPE_LABELS, RCA_BASELINE_METRIC_LABELS } from '@/features/ux-kit/labels/rca-labels';
import type { ActionForm } from '../../model/action-form';
import { plantDayStart } from '../../model/plant-day';
import { useRcaFormat } from '../../use-rca-format';
import { Absent, FactRows, type Fact } from './fact-rows';

const orAbsent = (text: string | null | undefined, absent: string) => (text && text.trim() ? text.trim() : <Absent>{absent}</Absent>);

/** Review of Add action (P03 D10): every field as it will be sent, absence in words. */
export function ActionFormReview({ form, recommendations }: { form: ActionForm; recommendations: readonly RcaRecommendationItem[] }) {
  const users = useUserNames([form.ownerId, form.verifierId]);
  const { shortDay, timezone } = useRcaFormat();
  const pickedDay = (value: string, absent: string) => (value ? shortDay(plantDayStart(value, timezone)) : <Absent>{absent}</Absent>);
  const recommendation = recommendations.find((rec) => rec.id === form.recommendationId)?.title;
  const facts: Fact[] = [
    { label: 'Action', value: orAbsent(form.title, 'No title') },
    { label: 'Owner', value: form.ownerId ? users.nameOf(form.ownerId) : <Absent>No owner</Absent> },
    { label: 'Type', value: orAbsent(RCA_ACTION_TYPE_LABELS[form.actionType], 'Not chosen') },
    { label: 'Implements', value: orAbsent(recommendation, 'No recommendation') },
    { label: 'Due', value: pickedDay(form.dueDate, 'No due date') },
    { label: 'Verification method', value: orAbsent(form.verificationMethod, 'Not stated') },
    { label: 'Verifier', value: form.verifierId ? users.nameOf(form.verifierId) : <Absent>Any RCA writer except the owner</Absent> },
    { label: 'Verify from', value: pickedDay(form.windowStart, 'Not planned') },
    { label: 'Verify until', value: pickedDay(form.windowEnd, 'Not planned') },
    { label: 'Baseline metric', value: orAbsent(RCA_BASELINE_METRIC_LABELS[form.baselineMetric], 'None') },
    { label: 'Baseline lookback', value: form.baselineDays.trim() ? `${form.baselineDays.trim()} days` : <Absent>RCA policy default</Absent> },
    { label: 'Claimed avoided loss', value: orAbsent(form.claimed.trim() ? `${form.claimed.trim()} ${REPORTING_CURRENCY}` : null, 'None') },
  ];
  return <FactRows facts={facts} testId="action-review" />;
}
