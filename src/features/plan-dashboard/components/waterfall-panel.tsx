import { useWaterfall } from '@/api/v2/queries/period-overview';
import type { LedgerKind, RevisionSelector, WaterfallView } from '@/api/v2/types/period-overview';
import { HEAD_CELL, unitHeading } from '@/features/ux-kit/data-table';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { humanize } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { Quantity } from '@/features/ux-kit/quantity';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { waterfallBarLabel } from '../model/display';
import { waterfallHelp } from '../model/period-card-help';
import { FigureCell } from './figure-cell';
import { ClosingBadge } from './waterfall-closing';
import { WaterfallChart } from './waterfall-chart';

export interface WaterfallPanelProps {
  periodId: string;
  ledger: LedgerKind;
  view: RevisionSelector;
}

function BarTable({ data }: { data: WaterfallView }) {
  const head = `${HEAD_CELL} py-1`;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" aria-label="Waterfall bars">
        <thead>
          <tr className="text-left">
            <th className={head}>Bar</th>
            <th className={`${head} ps-4 text-right`}>{unitHeading('Change', data.uom).header}</th>
            <th className={`${head} ps-4 text-right`}>{unitHeading('Running total', data.uom).header}</th>
          </tr>
        </thead>
        <tbody>
          {data.bars.map((bar) => (
            <tr key={bar.key} className="border-t" data-testid="waterfall-bar" data-key={bar.key} data-delta={bar.delta ?? ''} data-end={bar.end}>
              <td>{waterfallBarLabel(bar)}</td>
              <td className="whitespace-nowrap text-right">{bar.delta === null ? '—' : <FigureCell value={bar.delta} uom={data.uom} bare={data.uom !== null} />}</td>
              <td className="whitespace-nowrap text-right">
                <FigureCell value={bar.end} uom={data.uom} bare={data.uom !== null} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The waterfall inside the Accounting result card (owner P02 D4): the chart and the planned transition only — no bar
 * table (the statement view is the table); the closing check and the parts left out are the card's badge and "!".
 */
export function WaterfallBody({ data }: { data: WaterfallView }) {
  return (
    <div className="space-y-2" data-testid="waterfall" data-closes={data.closes ? 'true' : 'false'}>
      <WaterfallChart bars={data.bars} uom={data.uom} />
      {data.plannedTransition !== null && (
        <p className="text-xs text-muted-foreground" data-testid="waterfall-planned-transition">
          Planned grade transition (within standard, in the plan target): <Quantity value={data.plannedTransition} uom={data.uom} />
        </p>
      )}
    </div>
  );
}

/**
 * Ledger waterfall (plan 3.5 step 4; page 10 ruling 19): the server's bars from plan target (or capacity) through every
 * loss kind, tolerance adjustment and residual / overproduction to actual; the unit in the headings and the axis, the
 * server's closing check as a badge, the parts left out in one note, one help button. Its bars are not linked: the loss
 * lines above are its rows.
 */
export function WaterfallPanel({ periodId, ledger, view }: WaterfallPanelProps) {
  const waterfall = useWaterfall([periodId], ledger, view);
  const data = waterfall.data;
  const state = dataStateOf(waterfall, { isEmpty: data !== undefined && data.bars.length === 0 });
  const title = `Waterfall · ${ledger === 'plan' ? 'plan ledger' : 'capacity ledger'}`;
  return (
    <Section framed title={title} headingLevel={3} titleAside={data && <ClosingBadge closes={data.closes} />} help={waterfallHelp(ledger)} attributes={{ 'data-testid': 'waterfall', 'data-ledger': ledger, 'data-closes': data?.closes ? 'true' : 'false' }}>
      <DataState state={state} error={waterfall.error} detail={state === 'empty' ? 'No computable product part of the period for this ledger (see the checks above).' : undefined}>
        {data && (
          <div className="space-y-2">
            {data.excluded.length > 0 && (
              <WarningNote lead="Totals are incomplete:" testId="waterfall-excluded">
                product parts of the period left out: {data.excluded.map((e) => humanize(e.reason).toLowerCase()).join(', ')}.
              </WarningNote>
            )}
            <WaterfallChart bars={data.bars} uom={data.uom} />
            <BarTable data={data} />
            {data.plannedTransition !== null && (
              <p className="text-xs text-muted-foreground" data-testid="waterfall-planned-transition">
                Planned grade transition (within standard, already in the plan target): <Quantity value={data.plannedTransition} uom={data.uom} /> — not a loss
              </p>
            )}
          </div>
        )}
      </DataState>
    </Section>
  );
}
