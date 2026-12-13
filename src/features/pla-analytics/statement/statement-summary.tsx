import type { ReactNode } from 'react';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import type { StatementDrills } from '../model/statement-drills';
import { LossKindsCard } from './loss-kinds-card';
import { StatementKpis } from './statement-kpis';
import { StatementSheet } from './statement-sheet';

export interface StatementSummaryProps {
  statement: LossStatementView | null;
  drills: StatementDrills;
  /** the statement card's "!" glyphs */
  notes?: ReactNode;
  /** the statement card's head actions */
  actions?: ReactNode;
  emptyText: string;
}

/**
 * The head of a statement page (the window's, or one day's): the KPI strip, then the statement and the losses by kind
 * side by side from 1024 px (a bento of two cards), stacked below.
 */
export function StatementSummary({ statement, drills, notes, actions, emptyText }: StatementSummaryProps) {
  return (
    <>
      <StatementKpis statement={statement} drills={drills} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <StatementSheet statement={statement} notes={notes} actions={actions} emptyText={emptyText} />
        <LossKindsCard statement={statement} drills={drills.kinds} />
      </div>
    </>
  );
}
