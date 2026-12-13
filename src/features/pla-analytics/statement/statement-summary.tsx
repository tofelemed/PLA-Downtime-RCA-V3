import type { ReactNode } from 'react';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import type { StatementDrills } from '../model/statement-drills';
import { LossKindsCard } from './loss-kinds-card';
import { StatementKpis } from './statement-kpis';
import { StatementSheet } from './statement-sheet';

export interface StatementSummaryProps {
  statement: LossStatementView | null;
  drills: StatementDrills;
  /** the statement card's one "!" */
  notes?: ReactNode;
  /** the statement card's head actions */
  actions?: ReactNode;
  emptyText: string;
  /**
   * a third card: `under-kinds` — a short one (Recent days) closes the right column under the losses by kind; `beside`
   * — a wide one (By period) takes the right column and the losses by kind move under the statement
   */
  extra?: { card: ReactNode; place: 'under-kinds' | 'beside' };
}

/** One bento column: cards stacked 16 px apart, the last one stretched so both columns end on the same line. */
function BentoColumn({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-4 [&>*:last-child]:flex-1">{children}</div>;
}

/**
 * The head of a statement page (the window's, or one day's), owner 13 Dec 2026 round 2: the KPI strip, then a bento of
 * two columns from 1024 px (statement left, 2 : 3), each column's last card stretched to the taller one so no column
 * leaves an empty area; stacked below 1024 px.
 */
export function StatementSummary({ statement, drills, notes, actions, emptyText, extra }: StatementSummaryProps) {
  const sheet = <StatementSheet statement={statement} notes={notes} actions={actions} emptyText={emptyText} />;
  const kinds = <LossKindsCard statement={statement} drills={drills.kinds} />;
  const beside = extra?.place === 'beside';
  return (
    <>
      <StatementKpis statement={statement} drills={drills} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" data-testid="statement-bento">
        <BentoColumn>
          {sheet}
          {beside && kinds}
        </BentoColumn>
        <BentoColumn>
          {!beside && kinds}
          {extra?.card}
        </BentoColumn>
      </div>
    </>
  );
}
