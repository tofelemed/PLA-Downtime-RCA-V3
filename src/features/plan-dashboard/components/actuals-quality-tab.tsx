import { AdjustmentsSection } from '../adjustments/adjustments-section';
import { DispositionsSection } from '../dispositions/dispositions-section';
import { ActualsProvenance } from './actuals-provenance';

export interface ActualsQualityTabProps {
  /** null at `/periods/:periodId` (a period without a plan) */
  planId: string | null;
  periodId: string;
  timezone: string;
  /** a declared period: the Actuals card's "!" says the measured actuals are only the OT actual's fallback */
  declared: boolean;
}

/**
 * "Actuals & quality" (owner P02; the operator's only tab) as one bento: the Actuals card on the left, the Adjustments
 * and Dispositions tables stacked on the right; one column below 1280 px.
 */
export function ActualsQualityTab({ planId, periodId, timezone, declared }: ActualsQualityTabProps) {
  return (
    <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(17rem,1fr)_minmax(0,2fr)]" data-testid="actuals-quality-tab">
      <ActualsProvenance periodId={periodId} timezone={timezone} declared={declared} />
      <div className="min-w-0 space-y-4">
        <AdjustmentsSection planId={planId} periodId={periodId} />
        <DispositionsSection planId={planId} periodId={periodId} timezone={timezone} />
      </div>
    </div>
  );
}
