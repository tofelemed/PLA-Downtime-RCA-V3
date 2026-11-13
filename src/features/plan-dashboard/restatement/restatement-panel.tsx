import { useRestatement } from '@/api/v2/queries/restatement';
import type { DeltaFigureView, RestatementView, TotalsDeltaView } from '@/api/v2/types/restatement';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { HEAD_CELL } from '@/features/ux-kit/data-table';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { Section } from '@/features/ux-kit/page-layout';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { RESTATEMENT_FIGURE_LABELS } from '../model/restatement-labels';
import { useReasonCodeName } from '../hooks/use-reason-code-name';
import { reasonChangesOf } from '../model/reason-changes';
import { restatementHelp } from '../model/review-card-help';
import { PostingDecisionText } from './posting-decision-text';
import { PostingForm } from './posting-form';
import { RestatementValueRows } from './restatement-value-rows';

function Cell({ value, digits }: { value: string | null; digits: ReturnType<typeof useCalendarPreference>['digits'] }) {
  return <td className="px-2 text-right tabular-nums">{value === null ? '—' : formatDecimal(value, 2, digits)}</td>;
}

function QuantityText({ value, uom }: { value: string; uom: string | null }) {
  const { digits } = useCalendarPreference();
  return <>{formatDecimal(value, 2, digits)}{uom ? ` ${uom}` : ''}</>;
}

function Row({ label, figure, uom }: { label: string; figure: DeltaFigureView; uom: string | null }) {
  const { digits } = useCalendarPreference();
  const changed = figure.delta !== null && figure.delta !== '0';
  return (
    <tr className={changed ? 'font-medium' : 'text-muted-foreground'}>
      <th scope="row" className="px-2 text-left font-normal">
        {label}
        {uom ? ` (${uom})` : ''}
      </th>
      <Cell value={figure.old} digits={digits} />
      <Cell value={figure.new} digits={digits} />
      <Cell value={figure.delta} digits={digits} />
    </tr>
  );
}

function TotalsRows({ rows }: { rows: TotalsDeltaView[] }) {
  return (
    <>
      {rows.flatMap((t) =>
        Object.entries(t.figures).map(([key, figure]) => <Row key={`${t.uom}-${key}`} label={RESTATEMENT_FIGURE_LABELS[key] ?? key} figure={figure} uom={t.uom} />),
      )}
    </>
  );
}

function DeltaTable({ data }: { data: RestatementView }) {
  const reasonName = useReasonCodeName();
  const { changes, rest } = reasonChangesOf(data.lines);
  return (
    <table className="w-full text-sm" data-testid="restatement-delta">
      <thead>
        <tr className="border-b">
          <th scope="col" className={`${HEAD_CELL} px-2 py-1 text-left`}>Figure</th>
          <th scope="col" className={`${HEAD_CELL} px-2 py-1 text-right`}>Approved revision {data.supersededRevision}</th>
          <th scope="col" className={`${HEAD_CELL} px-2 py-1 text-right`}>Revision {data.revision}</th>
          <th scope="col" className={`${HEAD_CELL} px-2 py-1 text-right`}>Change</th>
        </tr>
      </thead>
      <tbody>
        <RestatementValueRows values={data.values} />
        <TotalsRows rows={data.totals} />
        <TotalsRows rows={data.actuals} />
        {changes.map((c) => (
          <tr key={`${c.kind}-${c.from ?? ''}-${c.to ?? ''}-${c.uom ?? ''}`} className="font-medium" data-testid="restatement-reason-change">
            <th className="px-2 text-left font-normal" colSpan={4}>
              Reason changed: {reasonName(c.from)} → {reasonName(c.to)} · {c.kind} loss line, <QuantityText value={c.quantity} uom={c.uom} /> unchanged
            </th>
          </tr>
        ))}
        {rest.map((l) => (
          <Row key={`${l.kind}-${l.reasonCodeId ?? ''}-${l.uom ?? ''}`} label={`Loss line · ${l.kind} · reason ${reasonName(l.reasonCodeId)}`} figure={l} uom={l.uom} />
        ))}
      </tbody>
    </table>
  );
}

/**
 * A restatement of an approved period (SME R5): old vs new figures from the server, the operational date
 * the figures describe, the loss value before / after, and finance's posting date and treatment (finance
 * approvers decide them once; a decided posting is read-only). A framed card with its one help button (UI review 10.4,
 * X20, D10): what a restatement is, the two dates, the treatments, decided once.
 */
export function RestatementPanel({ view }: { view: ReconciliationView }) {
  const pref = useCalendarPreference();
  const { canDecidePosting } = useCapabilities();
  const query = useRestatement(view.revision.supersedesId ? view.periodId : null, view.revision.revision);
  const data = query.data;
  if (!data) return null;
  const title = `Restatement of approved revision ${data.supersededRevision}${data.afterClose ? ' — correction after month close' : ''}`;
  return (
    <Section framed id="restatement" className="scroll-mt-24" title={title} headingLevel={3} help={restatementHelp()} attributes={{ 'data-testid': 'restatement-panel', 'data-highlight-label': 'the restatement posting' }}>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Operational date {formatShortDate(data.operationalEffectiveDate, pref)} · <PostingDecisionText data={data} />
        </p>
        <DeltaTable data={data} />
        {canDecidePosting && !data.posting && <PostingForm data={data} calendarPicker />}
        {canDecidePosting && data.posting && <p className="text-xs text-muted-foreground" data-testid="posting-final">The posting decision is final. To change it, propose a correction of this period: its new revision gets its own posting.</p>}
      </div>
    </Section>
  );
}
