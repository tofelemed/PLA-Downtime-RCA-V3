import { useRestatement } from '@/api/v2/queries/restatement';
import type { RestatementView } from '@/api/v2/types/restatement';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { HEAD_CELL } from '@/features/ux-kit/data-table';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { Section } from '@/features/ux-kit/page-layout';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { blankFiguresText } from '../model/restatement-rows';
import { useReasonCodeName } from '../hooks/use-reason-code-name';
import { reasonChangesOf } from '../model/reason-changes';
import { restatementHelp } from '../model/review-card-help';
import { DeltaRow, TotalsRows } from './delta-rows';
import { DELTA_BODY, DELTA_HEAD, DELTA_NAME, DELTA_ROW, DELTA_TABLE, deltaColumns } from './delta-table-layout';
import { PostingDecisionText } from './posting-decision-text';
import { PostingForm } from './posting-form';
import { RestatementValueRows } from './restatement-value-rows';

function QuantityText({ value, uom }: { value: string; uom: string | null }) {
  const { digits } = useCalendarPreference();
  return <>{formatDecimal(value, 2, digits)}{uom ? ` ${uom}` : ''}</>;
}

function DeltaTable({ data }: { data: RestatementView }) {
  const reasonName = useReasonCodeName();
  const { changes, rest } = reasonChangesOf(data.lines);
  const columns = deltaColumns(data.supersededRevision, data.revision);
  return (
    <table className={DELTA_TABLE} data-testid="restatement-delta">
      <thead className={DELTA_HEAD}>
        <tr className="border-b">
          <th scope="col" className={`${HEAD_CELL} px-2 py-1 text-left`}>Figure</th>
          {columns.map((name) => (
            <th key={name} scope="col" className={`${HEAD_CELL} px-2 py-1 text-right`}>{name}</th>
          ))}
        </tr>
      </thead>
      <tbody className={DELTA_BODY}>
        <RestatementValueRows values={data.values} columns={columns} />
        <TotalsRows rows={data.totals} columns={columns} />
        <TotalsRows rows={data.actuals} columns={columns} />
        {changes.map((c) => (
          <tr key={`${c.kind}-${c.from ?? ''}-${c.to ?? ''}-${c.uom ?? ''}`} className={`${DELTA_ROW} font-medium`} data-testid="restatement-reason-change">
            <th className={DELTA_NAME} colSpan={4}>
              Reason changed: {reasonName(c.from)} → {reasonName(c.to)} · {c.kind} loss line, <QuantityText value={c.quantity} uom={c.uom} /> unchanged
            </th>
          </tr>
        ))}
        {rest.map((l) => (
          <DeltaRow key={`${l.kind}-${l.reasonCodeId ?? ''}-${l.uom ?? ''}`} label={`Loss line · ${l.kind} · reason ${reasonName(l.reasonCodeId)}`} figure={l} uom={l.uom} columns={columns} />
        ))}
      </tbody>
    </table>
  );
}

/** The figures neither revision has, named once instead of rows of dashes. */
function BlankFigures({ data }: { data: RestatementView }) {
  const text = blankFiguresText([...data.totals, ...data.actuals]);
  return text ? <p className="text-xs text-muted-foreground" data-testid="restatement-blank-figures">{text}</p> : null;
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
        <BlankFigures data={data} />
        {canDecidePosting && !data.posting && <PostingForm data={data} calendarPicker />}
        {canDecidePosting && data.posting && <p className="text-xs text-muted-foreground" data-testid="posting-final">The posting decision is final. To change it, propose a correction of this period: its new revision gets its own posting.</p>}
      </div>
    </Section>
  );
}
