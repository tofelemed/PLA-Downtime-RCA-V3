import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { ReadinessBody, ReadinessFilters, RefreshChecks } from './equipment-readiness';
import type { GuideReadiness } from './use-guide-readiness';
import { useGuideUnitOptions } from './use-guide-unit-options';

/**
 * "Check readiness" (grey, top right of the guide's header, owner 14 Dec 2026): a wide dialog with every readiness check
 * of the chosen unit, a heading row per phase; the filters on the left of its head and "Refresh checks" at the right.
 * The checks are the guide's own (same filters, same request); the window stays calendar-only, at most 31 whole days.
 */
export function CheckReadinessButton({ guide }: { guide: GuideReadiness }) {
  const unit = useGuideUnitOptions(guide.unitId).text;
  return (
    <DialogShell
      size="lg"
      title="Readiness checks"
      subtitle={unit}
      testId="readiness-dialog"
      trigger={<Button variant="secondary">Check readiness</Button>}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ReadinessFilters guide={guide} />
          <div className="flex items-center gap-2">
            <RefreshChecks guide={guide} />
          </div>
        </div>
        <ReadinessBody guide={guide} />
      </div>
    </DialogShell>
  );
}
