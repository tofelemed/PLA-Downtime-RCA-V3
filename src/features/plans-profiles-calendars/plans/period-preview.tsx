import type { PlanPreviewView } from '@/api/v2/types/plans';
import { DataTable } from '@/features/ux-kit/data-table';
import { DISTRIBUTION_LABELS, labelOf } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { WarningNote } from '@/features/ux-kit/report-look';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { QUANTITY_DIGITS, withUnit } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useCalendarPreference } from '@/lib/dates';
import { PLAN_WARNING_LABELS } from '../model/plan-labels';
import { sumMatchesHeader } from '../model/plan-form';
import { previewColumns, previewStackedColumns } from './preview-columns';

export interface PeriodPreviewProps {
  preview: PlanPreviewView;
  /** the version's entered plan target (quantity basis), for the Σ comparison */
  headerTarget: string | null;
  timezone: string;
  productName: (id: string | null | undefined) => string;
}

/**
 * Σ of the server totals against the plan target (ruling 10): success "= plan target", danger "≠ plan target 672.00 t"
 * (generation refuses a mismatch), neutral with nothing to compare. The match compares the API's decimals; no sum here.
 */
function SumBadge({ preview, headerTarget }: Pick<PeriodPreviewProps, 'preview' | 'headerTarget'>) {
  const { decimal } = useNumberFormat();
  const quantity = (value: string | null, uom: string | null) => withUnit(decimal(value, QUANTITY_DIGITS), uom);
  const matches = sumMatchesHeader(preview.totals, headerTarget);
  const uom = preview.totals.length === 1 ? preview.totals[0].quantityUom : null;
  const totals = preview.totals.map((total) => quantity(total.target, total.quantityUom ?? '(unit unknown)')).join(' · ');
  const tone: StatusTone = matches === null ? 'neutral' : matches ? 'success' : 'danger';
  const comparison = matches === null ? '' : matches ? ' = plan target' : ` ≠ plan target ${quantity(headerTarget, uom)}`;
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="sum-badge" data-match={matches === null ? 'n/a' : String(matches)}>
      Σ {totals || 'no totals'}
      {comparison}
    </StatusBadge>
  );
}

/** One warning note listing each warning with its short time (ruling 10). */
function PreviewWarnings({ preview, timezone }: Pick<PeriodPreviewProps, 'preview' | 'timezone'>) {
  if (preview.warnings.length === 0) return null;
  return (
    <WarningNote lead="Preview warnings:" testId="preview-warnings" as="div">
      <ul className="list-disc space-y-0.5 pl-5">
        {preview.warnings.map((warning, index) => (
          <li key={`${warning.code}-${warning.at ?? index}`} data-code={warning.code}>
            {labelOf(PLAN_WARNING_LABELS, warning.code)}
            {warning.at && (
              <>
                {' · '}
                <PlantTime iso={warning.at} tz={timezone} short />
              </>
            )}
          </li>
        ))}
      </ul>
    </WarningNote>
  );
}

/** The preview: every period generation would store, its target and capacities, the Σ check and the warnings (20 per page). */
export function PeriodPreview({ preview, headerTarget, timezone, productName }: PeriodPreviewProps) {
  const { number } = useNumberFormat();
  const preference = useCalendarPreference();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const input = { timezone, productName, preference };
  return (
    <section className="space-y-2" data-testid="period-preview" aria-label={`Preview of version ${preview.version}`}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>
          <span className="font-medium">Preview of version {preview.version}</span> · {labelOf(DISTRIBUTION_LABELS, preview.distribution)} · {number(preview.periods.length)} periods, nothing stored
        </span>
        <SumBadge preview={preview} headerTarget={headerTarget} />
      </div>
      <PreviewWarnings preview={preview} timezone={timezone} />
      <DataTable caption="Previewed periods" columns={wide ? previewColumns(input) : previewStackedColumns(input)} rows={preview.periods} getRowKey={(p) => `${p.sliceId}-${p.utcStart}`} density="compact" />
    </section>
  );
}
