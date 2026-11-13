import { Link } from 'react-router-dom';
import { usePlanScenarios } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { PlanVersionView, PlanView } from '@/api/v2/types/plans';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { scenarioLabel } from '../model/plan-labels';

export interface PlanFormBandProps {
  plan: PlanView;
  /** the version the form edits, or the current version a new one starts from */
  version: PlanVersionView;
  kind: 'edit' | 'new-version';
  unitName: string;
  /** "Plan ↗" at the far end, only while the form is not on screen (a refusal or a notice) */
  exitTo: string | null;
}

/** The design system's read-only field at the band's 36 px height (as page 11's band). */
const READ_ONLY = 'inline-flex h-9 min-w-[9rem] max-w-full items-center truncate rounded-md border border-border-subtle bg-surface-raised px-3 text-sm';
const META = 'inline-flex h-9 items-center gap-2 whitespace-nowrap text-sm text-muted-foreground';
const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';

/**
 * The read-only band of the version forms (page 35 ruling 2): the plan, stated once, its unit, the version the form
 * starts from ("From version 1") or edits ("Version 2") with its badge, and the scenario; no selector, no steppers.
 */
export function PlanFormBand({ plan, version, kind, unitName, exitTo }: PlanFormBandProps) {
  const scenario = flattenPages(usePlanScenarios().data?.pages).find((s) => s.id === version.scenarioId);
  const end = exitTo ? (
    <Link to={exitTo} className={MAIN_EXIT}>
      Plan
      <ExitGlyph />
    </Link>
  ) : undefined;
  return (
    <PageBand label="Plan" testId="plan-form-band" end={end}>
      <span role="textbox" aria-readonly="true" aria-label="Plan" tabIndex={0} title={plan.name} className={READ_ONLY}>
        {plan.name}
      </span>
      <span className={META}>{unitName}</span>
      <span className={META}>
        {kind === 'new-version' ? `From version ${version.version}` : `Version ${version.version}`}
        <VersionStateBadge state={version.approvalState} />
      </span>
      {scenario && <span className={META}>{scenarioLabel(scenario)}</span>}
    </PageBand>
  );
}
