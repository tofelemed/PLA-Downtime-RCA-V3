import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { useGeneratePeriods, usePreviewPeriods } from '@/api/v2/queries/plans';
import { DISTRIBUTIONS, type Distribution, type PlanVersionView } from '@/api/v2/types/plans';
import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { refusalTitle } from '@/features/ux-kit/errors';
import { DISTRIBUTION_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { WarningNote } from '@/features/ux-kit/report-look';
import { TONE_TEXT_CLASS } from '@/features/ux-kit/status-tone';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { RefusalNotice } from '../components/refusal-notice';
import { planPeriodsHelp } from '../model/plan-page-help';
import { GenerationProgress } from './generation-progress';
import { PeriodPreview } from './period-preview';

export interface PeriodsCardProps {
  version: PlanVersionView;
  timezone: string;
  productName: (id: string | null | undefined) => string;
  /** the generation job the page follows across version refreshes (null before one is accepted) */
  job: { id: string | null; onAccepted: (jobId: string) => void };
}

const DISTRIBUTION_OPTIONS = ['', ...DISTRIBUTIONS] as const;

/** "Generated 18 Oct 15:40", or the warning that approval needs periods; a refused generation as a danger line. */
function GeneratedLine({ version, timezone }: { version: PlanVersionView; timezone: string }) {
  return (
    <>
      {version.periodsGeneratedAt ? (
        <p className="text-sm" data-testid="periods-generated">
          Generated <PlantTime iso={version.periodsGeneratedAt} tz={timezone} short />
        </p>
      ) : (
        <WarningNote lead="Not generated yet:" testId="periods-generated">
          approval needs generated periods.
        </WarningNote>
      )}
      {version.generationError && (
        <p className={cn('flex items-start gap-2 text-sm', TONE_TEXT_CLASS.danger)} role="alert" data-testid="generation-refused">
          <StatusIcon.error aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          Last generation refused: {refusalTitle(version.generationError.code, null)}
        </p>
      )}
    </>
  );
}

/**
 * The Periods card of an open version (page 34 rulings 9, 10; Ask 34.4): the generated line, then for plan writers the
 * unlabelled distribution select, "Preview periods" (the card's one primary) and "Generate periods", the generation's
 * progress, any refusal and the preview. Every figure of the preview is the server's.
 */
export function PeriodsCard({ version, timezone, productName, job }: PeriodsCardProps) {
  const { canWritePlans } = useCapabilities();
  const { isDeclared } = useLossAccountingMode(version.unitId);
  const preview = usePreviewPeriods();
  const generate = useGeneratePeriods();
  const [distribution, setDistribution] = useState<Distribution | ''>('');
  const input = { planId: version.planId, version: version.version, ...(distribution ? { distribution } : {}) };
  const runGenerate = async () => {
    const accepted = await generate.submit(input).catch(() => null);
    if (accepted) job.onAccepted(accepted.jobId);
  };
  // UI review 34.11: the Version card names the saved distribution, so its option reads "As saved"
  const optionLabel = (value: Distribution | '') => (value ? DISTRIBUTION_LABELS[value] : 'As saved');
  return (
    <Section framed title="Periods" help={planPeriodsHelp({ declared: isDeclared })} attributes={{ 'data-testid': 'open-version-actions' }}>
      <div className="space-y-3">
        <GeneratedLine version={version} timezone={timezone} />
        {canWritePlans && (
          <div className="flex flex-wrap items-end gap-2">
            {/* below 640 px the select takes the card's width, never the page's (UI review 34.11) */}
            <div className="w-full min-w-0 sm:w-auto" data-testid="preview-distribution-field">
              <BandSelect<Distribution | ''> id="previewDistribution" label="Distribution for the preview" value={distribution} options={DISTRIBUTION_OPTIONS} labelOf={optionLabel} onChange={setDistribution} widthClass="w-full sm:w-80" />
            </div>
            <Button size="sm" onClick={() => void preview.submit(input).catch(() => undefined)} disabled={preview.isPending} data-testid="plan-preview">
              Preview periods
            </Button>
            <Button size="sm" variant="outline" onClick={() => void runGenerate()} disabled={generate.isPending} data-testid="plan-generate">
              {generate.isPending ? 'Generating…' : 'Generate periods'}
            </Button>
          </div>
        )}
        {job.id && <GenerationProgress jobId={job.id} />}
        <RefusalNotice error={preview.error} timezone={timezone} />
        <RefusalNotice error={generate.error} timezone={timezone} />
        {preview.data && !preview.error && <PeriodPreview preview={preview.data} headerTarget={version.headerTarget} timezone={timezone} productName={productName} />}
      </div>
    </Section>
  );
}
