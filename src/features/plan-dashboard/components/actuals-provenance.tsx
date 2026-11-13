import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { labelOf, useProductNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { Quantity } from '@/features/ux-kit/quantity';
import { useCalendarPreference } from '@/lib/dates';
import { StatusIcon } from '@/lib/icons';
import { useUnitSignalNames } from '@/api/v2/queries/signals';
import { ACTUALS_METHOD_LABELS, ACTUALS_QUALITY_LABELS, findingText } from '../model/actuals-labels';
import { formatRatioPercent } from '../model/display';
import { actualsHelp } from '../model/period-card-help';
import { QualityClasses } from './quality-classes';
import { SourceSubstitution } from './source-substitution';
import { SourceSegmentGroups } from './source-segment-groups';

export interface ActualsProvenanceProps {
  periodId: string;
  timezone: string;
  /** a declared period: the accounting takes the OT system's actual, so the measured actuals are only its fallback */
  declared?: boolean;
}

/** The declared basis in one line above the measured actuals (backend `declared-ledger.ts` `actualOf`). */
export const DECLARED_ACTUALS_NOTE =
  'Declared period: the accounting uses the actual production the OT system declared. The measured actuals below count only when no declared actual exists.';

type DetailSlice = PeriodDetailView['slices'][number];

interface SliceProvenanceProps {
  slice: DetailSlice;
  timezone: string;
  productName: string;
  signalName: (signalId: string) => string | null;
}

type Finding = NonNullable<DetailSlice['actuals']>['exceptions'][number];

/** Problems in danger text with the error glyph, notes as plain text (page 10 ruling 20). */
function Findings({ exceptions }: { exceptions: readonly Finding[] }) {
  if (exceptions.length === 0) return null;
  return (
    <ul className="space-y-0.5 text-xs">
      {exceptions.map((e) => (
        <li key={`${e.code}-${e.from ?? ''}`} className={e.severity === 'problem' ? 'flex items-start gap-1 text-danger' : 'ps-4'} data-code={e.code}>
          {e.severity === 'problem' && <StatusIcon.error aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0" />}
          <span>
            {e.severity === 'problem' ? 'Problem: ' : 'Note: '}
            {findingText(e)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SliceProvenance({ slice, timezone, productName, signalName }: SliceProvenanceProps) {
  const actuals = slice.actuals;
  const { digits } = useCalendarPreference();
  return (
    <div className="space-y-1" data-testid="provenance-slice">
      <p className="font-medium">{productName}</p>
      {actuals ? (
        <>
          <p>
            Good <Quantity value={actuals.good} uom={actuals.uom} /> · gross <Quantity value={actuals.gross} uom={actuals.uom} /> · from {labelOf(ACTUALS_METHOD_LABELS, actuals.method, 'unknown source')} · coverage{' '}
            {formatRatioPercent(actuals.coverageRatio, digits)} · {labelOf(ACTUALS_QUALITY_LABELS, actuals.qualityState)}
          </p>
          {actuals.substitution && <SourceSubstitution substitution={actuals.substitution} />}
          {actuals.qualityClasses && <QualityClasses classes={actuals.qualityClasses} uom={actuals.uom} />}
          <SourceSegmentGroups segments={actuals.sourceSegments} uom={actuals.uom} timezone={timezone} coverageText={formatRatioPercent(actuals.coverageRatio, digits)} signalName={signalName} />
          <Findings exceptions={actuals.exceptions} />
        </>
      ) : (
        <p className="text-muted-foreground">No actuals calculated for this product yet.</p>
      )}
    </div>
  );
}

/**
 * The "Actuals" card, open (page 10 ruling 20; was the closed disclosure "Actuals provenance"): where the actuals come
 * from per product of the period — good, gross, source, coverage and quality, substitution, quality classes, source
 * segment groups (each still a disclosure) and findings — with one help button.
 */
export function ActualsProvenance({ periodId, timezone, declared = false }: ActualsProvenanceProps) {
  const period = useProductionPeriod(periodId);
  const products = useProductNames();
  const signalName = useUnitSignalNames(period.data?.data.unitId ?? null);
  const state = dataStateOf(period);
  return (
    <Section framed title="Actuals" headingLevel={3} help={actualsHelp()}>
      <div className="space-y-3 text-sm" data-testid="actuals-provenance">
        {declared && <p className="text-muted-foreground" data-testid="actuals-declared-note">{DECLARED_ACTUALS_NOTE}</p>}
        {state !== 'ready' || !period.data ? (
          <DataState state={state} error={period.error} onRetry={() => void period.refetch()} />
        ) : (
          period.data.data.slices.map((slice) => <SliceProvenance key={slice.id} slice={slice} timezone={timezone} productName={products.nameOf(slice.productId)} signalName={signalName} />)
        )}
      </div>
    </Section>
  );
}
