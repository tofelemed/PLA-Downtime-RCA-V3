import { useMemo } from 'react';
import { labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { plantLocalToUtc } from '@/lib/dates';
import { useAssetOptions } from '../hooks/use-asset-options';
import { usePlantFormat } from '../hooks/use-plant-format';
import type { EventFormValues } from '../model/event-form';
import { useEventHubEnv } from '../use-event-hub-env';
import { FormFacts, type FormFactItem } from './form-facts';
import { ImpactedPeriodsPart } from './impacted-periods-preview';
import { StepSection } from './step-section';
import type { StepPartProps } from './step-part';

export interface ReviewStepProps extends StepPartProps {
  /** the typed interval the impacted periods follow; null until a start is typed */
  interval: { from: string; to: string | null } | null;
  /** Save found nothing changed (page 31 ruling 20) */
  nothingToSave: boolean;
}

/** The reason in words: the split's count, the code's name, investigation pending, or not coded. */
function reasonText(values: EventFormValues, reasonName: (id: string) => string): string {
  if (values.splitEnabled && values.splitRows.length > 0) return `${values.splitRows.length} reasons`;
  if (values.reasonCodeId) return reasonName(values.reasonCodeId);
  return values.investigationPending ? 'Investigation pending' : 'Not coded';
}

/** What the review lists: the unit, type, asset, start, end (or the typed duration) and reason, as the form holds them. */
function useReviewFacts(values: EventFormValues): FormFactItem[] {
  const env = useEventHubEnv();
  const { shortDateTime } = usePlantFormat();
  const unitIds = useMemo(() => (values.unitId ? [values.unitId] : []), [values.unitId]);
  const assets = useAssetOptions(unitIds);
  const at = (local: string) => shortDateTime(plantLocalToUtc(local, env.timezone));
  const end: FormFactItem =
    values.intervalMode === 'duration' ? { term: 'Duration', value: values.durationMinutes } : { term: 'End', value: values.endLocal ? at(values.endLocal) : 'Ongoing' };
  return [
    { term: 'Unit', value: env.unitName(values.unitId) },
    { term: 'Type', value: labelOf(PHYSICAL_TYPE_LABELS, values.physicalType) },
    { term: 'Asset', value: assets.find((asset) => asset.value === values.assetId)?.label ?? 'Not recorded' },
    { term: 'Start', value: at(values.startLocal) },
    end,
    { term: 'Reason', value: reasonText(values, env.reasonName) },
  ];
}

/** Save with nothing changed says so (ruling 20). */
function NothingToSave({ shown }: { shown: boolean }) {
  if (!shown) return null;
  return (
    <p role="status" className="text-sm text-muted-foreground" data-testid="nothing-to-save">
      Nothing has changed, so there is nothing to save.
    </p>
  );
}

/** Step 5 "Review": the event in short facts, the periods a save recalculates, and "nothing to save" after an empty Save. */
export function ReviewStep({ form, event, interval, nothingToSave }: ReviewStepProps) {
  const facts = useReviewFacts(form.values);
  const unitId = event?.unitId ?? form.values.unitId;
  const shown = interval ? { from: interval.from, to: interval.to ?? event?.asOf ?? null } : null;
  return (
    <div className="space-y-4">
      <StepSection title="Review" testId="part-review">
        <FormFacts items={facts} testId="review-facts" />
      </StepSection>
      <ImpactedPeriodsPart unitId={unitId} interval={shown} />
      <NothingToSave shown={nothingToSave} />
    </div>
  );
}
