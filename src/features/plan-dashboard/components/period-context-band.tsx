import { Link } from 'react-router-dom';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import { Skeleton } from '@/components/ui/skeleton';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useUnitNames } from '@/features/ux-kit/labels';
import { useCalendarPreference } from '@/lib/dates';
import { periodRowLabel } from '../model/period-row-label';
import type { PeriodEntryState } from '../model/period-entry-state';

/** The way back at the band end: "Actuals & quality" with the period page's navigation state. */
export interface PeriodContextExit {
  to: string;
  label: string;
  state?: PeriodEntryState;
}

export interface PeriodContextBandProps {
  /** the period the form belongs to; undefined while it loads or after it failed */
  detail: PeriodDetailView | undefined;
  loading: boolean;
  /** the exit at the band end, only while the form is not on screen (pages 11 and 12, ruling 3) */
  exit: PeriodContextExit | null;
  /** opt-in: the band's test id */
  testId?: string;
  /** opt-in: the read-only period field's test id */
  periodTestId?: string;
}

/** The design system's read-only field at the band's 36 px height (skill §8, D2-2). */
const READ_ONLY = 'inline-flex h-9 min-w-[9rem] items-center whitespace-nowrap rounded-md border border-border-subtle bg-surface-raised px-3 text-sm';
const UNIT = 'inline-flex h-9 items-center whitespace-nowrap text-sm text-muted-foreground';
const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';

/** "29 Oct · Day" (page 9's short form, as the period page's band), then the unit's name once the names are known. */
function PeriodFacts({ detail, testId }: { detail: PeriodDetailView; testId?: string }) {
  const display = useCalendarPreference();
  const units = useUnitNames();
  return (
    <>
      <span role="textbox" aria-readonly="true" aria-label="Period" tabIndex={0} data-testid={testId} className={READ_ONLY}>
        {periodRowLabel(detail, false, display)}
      </span>
      {!units.isLoading && <span className={UNIT}>{units.nameOf(detail.unitId)}</span>}
    </>
  );
}

function PeriodSkeleton() {
  return (
    <div role="status" aria-label="Loading the period" className="flex items-center gap-3">
      <Skeleton className="h-9 w-36" />
      <Skeleton className="h-3.5 w-28" />
    </div>
  );
}

/**
 * The band of a form opened from a period (pages 11 and 12, rulings 2 and 3): the period, stated once and read-only,
 * and its unit — no selector, the form belongs to that period. The band end holds the way back only while the form is
 * not on screen (no access, a failed read); with the form, Cancel is the one way back.
 */
export function PeriodContextBand({ detail, loading, exit, testId, periodTestId }: PeriodContextBandProps) {
  const end = exit ? (
    <Link to={exit.to} state={exit.state} className={MAIN_EXIT}>
      {exit.label}
      <ExitGlyph />
    </Link>
  ) : undefined;
  return (
    <PageBand label="Period" testId={testId} end={end}>
      {loading ? <PeriodSkeleton /> : detail && <PeriodFacts detail={detail} testId={periodTestId} />}
    </PageBand>
  );
}
