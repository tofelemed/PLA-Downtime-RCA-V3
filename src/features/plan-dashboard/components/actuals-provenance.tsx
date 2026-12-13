import type { ReactNode } from 'react';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { labelOf, useProductNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { useCalendarPreference } from '@/lib/dates';
import { useUnitSignalNames } from '@/api/v2/queries/signals';
import { ACTUALS_METHOD_LABELS, ACTUALS_QUALITY_LABELS, ACTUALS_QUALITY_TONES } from '../model/actuals-labels';
import { actualsNotices } from '../model/actuals-notices';
import { formatRatioPercent } from '../model/display';
import { QualityClasses } from './quality-classes';
import { SourceSubstitution } from './source-substitution';
import { SourceSegmentGroups } from './source-segment-groups';

export interface ActualsProvenanceProps {
  periodId: string;
  timezone: string;
  /** a declared period: the accounting takes the OT system's actual, so the measured actuals are only its fallback */
  declared?: boolean;
}

type DetailSlice = PeriodDetailView['slices'][number];

interface SliceProvenanceProps {
  slice: DetailSlice;
  timezone: string;
  productName: string;
  signalName: (signalId: string) => string | null;
}

/** One label and its one value (owner P02: never two values in one cell). */
function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="contents">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="min-w-0 tabular-nums">{children}</dd>
    </div>
  );
}

function QualityBadge({ state }: { state: string }) {
  const tone = toneOf(ACTUALS_QUALITY_TONES, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {labelOf(ACTUALS_QUALITY_LABELS, state)}
    </StatusBadge>
  );
}

/** A product's actuals as labels and values: Good, Gross, Source, Coverage, State, then its segment groups. */
function SliceProvenance({ slice, timezone, productName, signalName }: SliceProvenanceProps) {
  const actuals = slice.actuals;
  const { digits } = useCalendarPreference();
  return (
    <div className="space-y-2" data-testid="provenance-slice">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-[13px]">
        <Fact term="Product">{productName}</Fact>
        {actuals ? (
          <>
            <Fact term="Good"><Quantity value={actuals.good} uom={actuals.uom} /></Fact>
            <Fact term="Gross"><Quantity value={actuals.gross} uom={actuals.uom} /></Fact>
            <Fact term="Source">{labelOf(ACTUALS_METHOD_LABELS, actuals.method, 'unknown source')}</Fact>
            <Fact term="Coverage">{formatRatioPercent(actuals.coverageRatio, digits)}</Fact>
            <Fact term="State"><QualityBadge state={actuals.qualityState} /></Fact>
            {actuals.sourceSegments.length > 0 && (
              <Fact term="Segments">
                <SourceSegmentGroups segments={actuals.sourceSegments} uom={actuals.uom} timezone={timezone} signalName={signalName} />
              </Fact>
            )}
          </>
        ) : (
          <Fact term="State">Not calculated</Fact>
        )}
      </dl>
      {actuals?.substitution && <SourceSubstitution substitution={actuals.substitution} />}
      {actuals?.qualityClasses && <QualityClasses classes={actuals.qualityClasses} uom={actuals.uom} />}
    </div>
  );
}

/**
 * The "Actuals" card (owner P02): per product of the period its good and gross output, source, coverage and state, one
 * value each, with the source segment groups behind a disclosure. The declared basis and the findings are the card's
 * one "!" (red when a finding is a problem); no help.
 */
export function ActualsProvenance({ periodId, timezone, declared = false }: ActualsProvenanceProps) {
  const period = useProductionPeriod(periodId);
  const products = useProductNames();
  const signalName = useUnitSignalNames(period.data?.data.unitId ?? null);
  const state = dataStateOf(period);
  const slices = period.data?.data.slices ?? [];
  const notices = actualsNotices(slices, declared, products.nameOf);
  const glyph = notices.lines.length > 0 ? <WarnGlyph text={notices.lines} tone={notices.tone} testId="actuals-notices" /> : undefined;
  return (
    <Section framed title="Actuals" headingLevel={3} titleAside={glyph} className="h-full">
      <div className="space-y-4" data-testid="actuals-provenance">
        {state !== 'ready' || !period.data ? (
          <DataState state={state} error={period.error} onRetry={() => void period.refetch()} />
        ) : (
          slices.map((slice) => <SliceProvenance key={slice.id} slice={slice} timezone={timezone} productName={products.nameOf(slice.productId)} signalName={signalName} />)
        )}
      </div>
    </Section>
  );
}
