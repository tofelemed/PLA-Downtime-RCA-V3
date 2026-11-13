import type { ReactNode } from 'react';
import { useProductionDay } from '@/api/v2/queries/production-days';
import type { ProductionEventView } from '@/api/v2/types/events';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { LossAccountingStatement, StatementMarker } from '@/features/plan-dashboard/components/loss-accounting-statement';
import { useStatementHelp } from '@/features/plan-dashboard/hooks/use-statement-help';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { NO_ACCOUNTING_PERIOD } from '../model/accounting-link';

const TITLE = 'Day accounting';

/** The card's help: the PLA statement parts under the page's eyebrow, with today's description sentence (ruling 22). */
const HELP_OPTIONS = {
  eyebrow: 'Event',
  title: 'About day accounting',
  whatItShows: 'The accounting statement of the production day this event belongs to, as the day’s periods add up. The day’s figures include every event of the day; this event’s lines are part of them.',
};

function DayCard({ statement, children }: { statement: LossStatementView | null; children: ReactNode }) {
  const help = useStatementHelp(statement, HELP_OPTIONS);
  return (
    <Section framed title={TITLE} titleAside={statement ? <StatementMarker statement={statement} /> : undefined} help={help} attributes={{ 'data-testid': 'day-accounting' }}>
      {children}
    </Section>
  );
}

/** The day's statement, as the server sums it, or the empty note while the day has no calculated period. */
function DayStatement({ unitId, localDate }: { unitId: string; localDate: string }) {
  const day = useProductionDay(unitId, localDate);
  const statement = day.data?.accounting?.statement ?? null;
  const isEmpty = day.data !== undefined && statement === null;
  return (
    <DayCard statement={statement}>
      <DataState state={dataStateOf(day, { isEmpty })} error={day.error} onRetry={() => void day.refetch()} detail="The day has no calculated period yet.">
        {statement && <LossAccountingStatement statement={statement} title={TITLE} captionInHead marker={false} testId="day-accounting-statement" />}
      </DataState>
    </DayCard>
  );
}

/**
 * Task 13 "Day accounting" as one report card (page 30 ruling 22): the statement of the production day the event's period
 * belongs to (the server sums the day's periods), its marker and help in the head, the compact list alone below. The
 * band's "View accounting ↗" is the page's one link to the statement.
 */
export function DayAccountingCard({ event }: { event: ProductionEventView }) {
  const period = event.accountingPeriod ?? null;
  if (!period) {
    return (
      <DayCard statement={null}>
        <p className="text-sm text-muted-foreground" data-testid="day-accounting-none">
          {NO_ACCOUNTING_PERIOD}.
        </p>
      </DayCard>
    );
  }
  return <DayStatement unitId={event.unitId} localDate={period.localDate} />;
}
