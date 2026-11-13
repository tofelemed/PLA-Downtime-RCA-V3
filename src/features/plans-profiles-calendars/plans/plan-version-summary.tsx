import type { ReactNode } from 'react';
import type { PlanVersionView } from '@/api/v2/types/plans';
import { BASIS_SHORT_LABELS, DISTRIBUTION_LABELS, labelOf } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface PlanVersionSummaryProps {
  version: PlanVersionView;
  timezone: string;
  /** the unit of the targets when every product's profile agrees (e.g. "t"); null when they differ or are unknown */
  uom?: string | null;
  /** the Periods fact: an approved or superseded version has no Periods card, so it sits here (ruling 9) */
  withPeriods: boolean;
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{term}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/** "672.00 t", or the bare figure "672.00 · in each product's profile unit" when the products' units differ (ruling 6). */
function PlanTarget({ version, uom }: { version: PlanVersionView; uom: string | null }) {
  const { decimal } = useNumberFormat();
  if (version.headerTarget == null) {
    const absent = version.basis === 'time' ? 'From the schedule and the planning rate' : 'Not set';
    return <span className="text-muted-foreground" data-testid="plan-header-target">{absent}</span>;
  }
  if (uom) {
    return (
      <span className="font-medium" data-testid="plan-header-target">
        <Quantity value={version.headerTarget} uom={uom} />
      </span>
    );
  }
  return (
    <span data-testid="plan-header-target">
      <span className="font-medium tabular-nums">{decimal(version.headerTarget)}</span>
      <span className="text-muted-foreground"> · in each product’s profile unit</span>
    </span>
  );
}

/**
 * The version's facts (page 34 rulings 6, 7, 13): Basis · Distribution · Plan target · Window · Periods, two columns
 * from 640 px; dates in the short plant form. Targets are in each product's profile unit; nothing is computed here.
 */
export function PlanVersionSummary({ version, timezone, uom = null, withPeriods }: PlanVersionSummaryProps) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2" data-testid="plan-facts">
      <Fact term="Basis">{labelOf(BASIS_SHORT_LABELS, version.basis)}</Fact>
      <Fact term="Distribution">{labelOf(DISTRIBUTION_LABELS, version.distribution)}</Fact>
      <Fact term="Plan target">
        <PlanTarget version={version} uom={uom} />
      </Fact>
      <Fact term="Window">
        <PlantTimeRange short from={version.validFrom} to={version.validTo} tz={timezone} />
      </Fact>
      {withPeriods && (
        <Fact term="Periods">
          <span data-testid="periods-generated">
            {version.periodsGeneratedAt ? (
              <>
                Generated <PlantTime iso={version.periodsGeneratedAt} tz={timezone} short />
              </>
            ) : (
              'Not generated yet'
            )}
          </span>
        </Fact>
      )}
    </dl>
  );
}
