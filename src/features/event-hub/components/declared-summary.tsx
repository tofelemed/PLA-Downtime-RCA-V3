import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import type { ReactNode } from 'react';
import type { DeclaredFigures } from '@/api/v2/types/events';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { planText } from '../model/production-loss';

function Fact({ term, children, testId }: { term: string; children: ReactNode; testId: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd data-testid={testId}>{children}</dd>
    </>
  );
}

const NOT_STATED = 'Not stated';

/**
 * Declared mode (page 30 ruling 13): the day's declared loss in one row — "25.00 t · planned 240.00 t · actual 215.00 t",
 * the glossary's word as the list's column, two decimals, parts OT did not send left out — then the measurement quality,
 * the OT status and the OT plan. Rows of the event card's `dl`.
 */
export function DeclaredSummary({ figures }: { figures: DeclaredFigures }) {
  const { decimal } = useNumberFormat();
  const tonnes = (value: number | null) => (value === null ? null : `${decimal(String(value), QUANTITY_DIGITS)} ${figures.uom}`);
  const parts = [
    tonnes(figures.shortfall) && <span key="shortfall" data-testid="declared-shortfall">{tonnes(figures.shortfall)}</span>,
    tonnes(figures.planned) && <span key="planned" data-testid="declared-planned">planned {tonnes(figures.planned)}</span>,
    tonnes(figures.actual) && <span key="actual" data-testid="declared-actual">actual {tonnes(figures.actual)}</span>,
  ].filter(Boolean);
  const plan = figures.plan ? planText(figures.plan) : '';
  return (
    <>
      <Fact term="Declared loss" testId="declared-loss">
        {parts.length === 0 ? NOT_STATED : parts.map((part, i) => <span key={i}>{i > 0 && ' · '}{part}</span>)}
      </Fact>
      <Fact term="Measurement quality" testId="declared-quality">{figures.measurementQuality ?? NOT_STATED}</Fact>
      <Fact term="OT status" testId="declared-status">{figures.sourceStatus ?? NOT_STATED}</Fact>
      {plan && <Fact term="OT plan" testId="declared-plan">{plan}</Fact>}
    </>
  );
}
