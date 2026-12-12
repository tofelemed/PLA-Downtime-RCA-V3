import { useMonthClose } from '@/api/v2/queries/month-close';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { plantDaysOf } from '@/features/pla-analytics/model/window-range';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import { ReportExportBar } from '../components/report-export-bar';
import { monthToDateDays } from '../model/month-to-date';
import { useDaysFrom } from '../use-days-from';
import { DailyOeeCard } from './daily-oee-card';
import { EventStatusCard } from './event-status-card';
import { ProductionTable } from './production-table';
import { LossBreakdownCards } from '../components/loss-breakdown-cards';

interface SectionProps {
  scope: AnalyticsScope;
  dayStart: string;
  title: string;
  testId: string;
  /** the month to date names its own days; the selected period's days are in the filter row already (owner 13 Dec) */
  showDates?: boolean;
}

/** One window's OEE and production; the month to date names its days in the heading ("Month to date · 1 – 11 Dec"). */
function Section({ scope, dayStart, title, testId, showDates = false }: SectionProps) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const days = plantDaysOf({ from: scope.from, to: scope.to }, env.timezone, dayStart);
  const dates = showDates && days.start ? ` · ${formatShortDateRange(days.start, days.end, pref)}` : '';
  return (
    <section className="space-y-3" data-testid={testId} aria-label={title}>
      <h2 className="text-lg font-semibold">
        {title}
        {dates}
      </h2>
      <DailyOeeCard scope={scope} />
      <ProductionTable scope={scope} title="Production by product" testId={`${testId}-production`} />
    </section>
  );
}

/**
 * Daily production report (R1, morning meeting): the chosen production days and the financial month to
 * date — OEE with its components, output against plan per product with prime and off-grade — then the
 * largest losses and how far the events are coded. Every figure is a server read of the shown runs.
 */
export function DailyReport({ scope, dayStart }: { scope: AnalyticsScope; dayStart: string }) {
  const env = useEventHubEnv();
  // the month to date counts in the plant's financial calendar (month close policy); none until it is known
  const calendar = useMonthClose('current').data?.calendar;
  const mtd = useDaysFrom(calendar ? monthToDateDays(scope, { dayStart, timeZone: env.timezone, calendar }) : null, scope.to);
  return (
    <div className="space-y-6" data-testid="daily-report">
      <ReportExportBar kind="daily" query={{ ...scopeBase(scope), monthFrom: mtd?.from }} timezone={env.timezone} />
      <Section scope={scope} dayStart={dayStart} title="Selected period" testId="daily-days" />
      {mtd && <Section scope={{ ...scope, ...mtd, windowLabel: 'Month to date' }} dayStart={dayStart} title="Month to date" testId="daily-mtd" showDates />}
      <LossBreakdownCards scope={scope} groupBy="reason" limit={5} title="Top 5 losses" testId="daily-top-losses" />
      <EventStatusCard scope={scope} />
    </div>
  );
}
