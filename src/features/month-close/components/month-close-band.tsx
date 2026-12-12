import type { MonthCloseView } from '@/api/v2/types/month-close';
import { PageBand } from '@/features/ux-kit/band/page-band';
import { useUnitNames } from '@/features/ux-kit/labels/use-unit-names';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import { ExceptionFilters } from '../exceptions/exception-filters';
import { typeLabel } from '../exceptions/exception-model';
import { useExceptionParams } from '../exceptions/use-exception-params';
import type { CloseSection } from '../model/close-section';
import { monthLabelOf } from '../model/month-label';
import { MonthNav } from './month-nav';

interface BandProps {
  view: MonthCloseView;
  onSelect: (month: string) => void;
}

const LABEL = 'Month close scope';

/** The month's first and last plant dates beside the month field ("23 Sep – 22 Oct 2026"). */
function MonthDates({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  return (
    <span className="inline-flex h-9 items-center whitespace-nowrap text-sm text-muted-foreground" data-testid="close-month-dates">
      {formatShortDateRange(view.firstDate, view.lastDate, pref)}
    </span>
  );
}

/** Exceptions: line 2 holds the unit and problem filters; the phone button reads "Aban 1405 · All units · All problems". */
function ExceptionsBand({ view, onSelect, month }: BandProps & { month: string }) {
  const filters = useExceptionParams();
  const units = useUnitNames();
  const unit = filters.unitId ? units.nameOf(filters.unitId) : 'All units';
  const summary = `${unit} · ${filters.type ? typeLabel(filters.type) : 'All problems'}`;
  const content = <ExceptionFilters type={filters.type} unitId={filters.unitId} onChange={filters.set} />;
  return (
    <PageBand label={LABEL} summary={`${month} · ${summary}`} second={{ label: 'Exception filters', summary, content }}>
      <MonthNav view={view} onSelect={onSelect} />
      <MonthDates view={view} />
    </PageBand>
  );
}

/**
 * The month close's band (page 37 ruling 2): line 1 the month field with ‹ newer and › older and the month's dates; on Exceptions only, line 2
 * the unit and problem filters. Below 640 px one button reading the month ("Aban 1405") that opens every control in a
 * sheet. The unit list is read only on Exceptions.
 */
export function MonthCloseBand({ view, section, onSelect }: BandProps & { section: CloseSection }) {
  const month = monthLabelOf(view.monthKey, view.calendar, useCalendarPreference().digits);
  if (section === 'exceptions') return <ExceptionsBand view={view} onSelect={onSelect} month={month} />;
  return (
    <PageBand label={LABEL} summary={month}>
      <MonthNav view={view} onSelect={onSelect} />
      <MonthDates view={view} />
    </PageBand>
  );
}
