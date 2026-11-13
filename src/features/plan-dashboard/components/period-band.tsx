import { Link, useLocation } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { LEDGER_LABELS, REVISION_SELECTOR_LABELS } from '@/features/ux-kit/labels';
import type { PeriodOptionsScope } from '../hooks/use-period-options';
import { usePeriodSelection } from '../hooks/use-period-selection';
import { periodExits } from '../model/period-exits';
import type { PeriodSection } from '../model/period-navigation';
import { DetailToolbar } from './detail-toolbar';
import { PeriodSelect } from './period-select';

/** The plan the period is opened under: its unit and window (the selector's list) and the unit's name. */
export interface PeriodBandPlan extends PeriodOptionsScope {
  unitName: string;
}

export interface PeriodBandProps {
  planId: string;
  periodId: string;
  section: PeriodSection;
  /** null while the plan loads or failed: the selector shows the period, without its list, steps or unit */
  plan: PeriodBandPlan | null;
  timezone: string;
  /** what the shown revision allows in the second line; unknown while it loads (both offered) */
  choices?: { canShowApproved: boolean; declared: boolean };
}

const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';
const EXIT = 'text-sm font-medium text-primary hover:underline';

/** The exits the header held, at the band's far end (ruling 6): the main one outlined, the others flat, one exit glyph. */
function PeriodExits({ planId }: { planId: string }) {
  const { state } = useLocation();
  const { canViewAnalysis } = useCapabilities();
  return (
    <>
      {periodExits({ state, canViewAnalysis, planId }).map((exit) => (
        <Link key={exit.label} to={exit.to} className={exit.main ? MAIN_EXIT : EXIT}>
          {exit.label}
          <ExitGlyph />
        </Link>
      ))}
    </>
  );
}

/**
 * The period page's band (page 10 rulings 2–7; object-page band, UI review X18): line 1 the period — selector with its
 * ‹ › steps and the unit — with the exits at the far end; line 2 the revision and ledger, which fold into one button and
 * a sheet below 640 px. It renders while the plan or the period loads or fails, so another period can be chosen.
 */
export function PeriodBand({ planId, periodId, section, plan, timezone, choices = { canShowApproved: true, declared: false } }: PeriodBandProps) {
  const selection = usePeriodSelection();
  const second = {
    label: 'Revision and ledger',
    summary: `${REVISION_SELECTOR_LABELS[selection.view]} · ${LEDGER_LABELS[selection.ledger]}`,
    content: <DetailToolbar view={selection.view} onView={selection.onView} ledger={selection.ledger} onLedger={selection.onLedger} {...choices} />,
  };
  return (
    <PageBand label="Period" testId="period-band" end={<PeriodExits planId={planId} />} second={second}>
      <PeriodSelect planId={planId} periodId={periodId} section={section} scope={plan} timezone={timezone} />
      {plan && <span className="inline-flex h-9 items-center whitespace-nowrap text-sm text-muted-foreground">{plan.unitName}</span>}
    </PageBand>
  );
}
