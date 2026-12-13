import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { TO_APPROVE_PATH } from '@/features/month-close/my-work-tabs';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { ReadinessFilterFields } from './readiness-filter-fields';
import { WINDOW_ERROR } from './readiness-model';
import { useGuideBandSummary } from './use-guide-band-summary';
import type { GuideReadiness } from './use-guide-readiness';
import { useGuideUnitOptions } from './use-guide-unit-options';

export interface GuideBandProps {
  guide: GuideReadiness;
  onUnitChange: (unitId: string) => void;
}

/** "To approve ↗" (My work's approvals tab, owner 13 Dec 2026) at the band's far end (ruling 4): flat, the exit glyph. */
function ApprovalsLink() {
  return (
    <Link to={TO_APPROVE_PATH} className="text-sm font-medium text-primary hover:underline">
      To approve
      <ExitGlyph />
    </Link>
  );
}

/** The readiness filters of the chosen unit; remounted per plant, user and unit, as the readiness card was. */
function filterLine(guide: GuideReadiness) {
  if (!guide.storageKey) return null;
  return (
    <ReadinessFilterFields
      key={guide.storageKey}
      filters={guide.filters}
      onChange={guide.setFilters}
      timezone={guide.timezone}
      windowError={guide.invalidWindow ? WINDOW_ERROR : null}
    />
  );
}

/**
 * The guide's band (page 43 rulings 2–4): line 1 the unit selector, unlabelled and named by its options ("No unit
 * chosen" clears `unitId`); with a unit, line 2 holds the readiness filters and the far end "To approve ↗" for the
 * roles that reach the inbox. Below 640 px the whole band folds into one summary button, but only with a unit: a band of one
 * field never folds (UI review 43.2).
 */
export function GuideBand({ guide, onUnitChange }: GuideBandProps) {
  const units = useGuideUnitOptions(guide.unitId);
  const { canReachApprovals } = useCapabilities();
  const summary = useGuideBandSummary(guide, units.text);
  const end = guide.unitId && canReachApprovals ? <ApprovalsLink /> : undefined;
  return (
    <PageBand label="Guide scope" testId="guide-band" summary={guide.unitId ? summary : undefined} end={end} second={{ label: 'Readiness filters', summary, content: filterLine(guide) }}>
      <ObjectSearchSelect
        mode="single"
        label="Production unit"
        widthClass="sm:w-80"
        allLabel={units.text}
        options={units.options}
        selected={[guide.unitId]}
        onChange={(next) => onUnitChange(next[0] ?? '')}
        testId="guide-unit"
      />
    </PageBand>
  );
}
