import { OmitType } from '@nestjs/swagger';
import { EntityManager } from 'typeorm';
import { moneyNotVisible } from '../../../auth/money/money-access';
import { toDec } from '../../../domain/actuals/decimal';
import {
  ReportCell,
  ReportColumn,
  ReportSection,
  ReportTable,
} from '../../../exports/report/report-document';
import { LossValueReportQueryDto } from '../../reports/loss-value-v2.dto';
import {
  CurrencyValueView,
  LossValueGroupView,
  LossValueReportView,
} from '../../reports/loss-value-report';
import { ComponentGroupView } from '../../reports/loss-value-components';
import { resolveReportScope } from '../../reports/report-scope';
import { documentOf } from './document-parts';
import { COMPONENT_LABELS, labelOf, valuationNotes } from './pla-labels';
import { BuildInput, BuiltReport, ReportKind, windowOf } from './report-kind';

/**
 * Loss value export: the Reports page's window, units, products and ledger; the views are the page's (unit rows in
 * contribution margin, the breakdown in economic impact), so `groupBy` and `metric` are not taken.
 */
export class ValueExportQueryDto extends OmitType(LossValueReportQueryDto, [
  'groupBy',
  'metric',
] as const) {}

const LEDGERS: Readonly<Record<string, string>> = {
  plan: 'plan ledger',
  capacity: 'capacity ledger',
};

const VALUE_COLUMNS: ReportColumn[] = [
  { label: 'Value', type: 'number', places: 2, width: 1.4 },
  { label: 'Currency', type: 'text', width: 0.6 },
];

/** A row per currency of a value (`—` row when the server has none), the label and the extra cells first and last. */
function valueRows(
  label: string,
  currencies: ReadonlyArray<
    Pick<CurrencyValueView, 'currency' | 'amount' | 'status' | 'reasons'>
  >,
  extra: ReportCell[] = [],
): ReportCell[][] {
  if (currencies.length === 0) return [[label, null, null, ...extra, '']];
  return currencies.map((c) => [
    label,
    c.amount,
    c.currency,
    ...extra,
    valuationNotes(c),
  ]);
}

const amountIn = (group: LossValueGroupView, currency: string) =>
  toDec(group.currencies.find((c) => c.currency === currency)?.amount);

/** Largest value first in the reporting currency; rows without an amount last (the page's order). */
function rankedByValue(
  groups: readonly LossValueGroupView[],
  currency: string,
): LossValueGroupView[] {
  return [...groups].sort((a, b) => {
    const [x, y] = [amountIn(a, currency), amountIn(b, currency)];
    if (x !== null && y !== null) return y.comparedTo(x);
    return Number(x === null) - Number(y === null);
  });
}

/** Loss value by unit (the page's "Loss value" card) with the server total when two or more units are listed. */
export function unitValueTable(
  view: LossValueReportView,
  names: ReadonlyMap<string, string>,
  context: { ledger: string; currency: string },
): ReportTable {
  const groups = rankedByValue(view.groups, context.currency);
  const total =
    groups.length > 1
      ? valueRows(`Total (${groups.length} units)`, view.total.currencies)
      : [];
  return {
    kind: 'table',
    title: `Loss value · ${view.label} · ${LEDGERS[context.ledger] ?? context.ledger}`,
    sheet: 'Loss value',
    columns: [
      { label: 'Unit', type: 'text', width: 2 },
      ...VALUE_COLUMNS,
      { label: 'Notes', type: 'text', width: 2 },
    ],
    rows: [
      ...groups.flatMap((g) =>
        valueRows(names.get(g.key) ?? 'Unknown unit', g.currencies),
      ),
      ...total,
    ],
  };
}

/** One component: its value rows, then a row per further unit of measure of its quantities. */
function componentRows(group: ComponentGroupView): ReportCell[][] {
  const [first, ...more] = group.quantities;
  const label = labelOf(COMPONENT_LABELS, group.key);
  // the "Not valued" part names itself: its value cell stays empty, its reasons are kept
  const value =
    group.key === 'unvalued'
      ? group.currencies.map((c) => ({ ...c, amount: null }))
      : group.currencies;
  const rows = valueRows(label, value, [
    first?.quantity ?? null,
    first?.uom ?? null,
  ]);
  const further = more.map((q) => ['', null, null, q.quantity, q.uom, '']);
  return [...rows, ...further];
}

/** The economic view by component (the page's "Economic impact by component" card) with the server total. */
export function componentTable(
  view: LossValueReportView,
  ledger: string,
): ReportTable {
  const components = view.components ?? [];
  const total =
    components.length > 1
      ? valueRows(
          `Total (${components.length} components)`,
          view.total.currencies,
          [null, null],
        )
      : [];
  return {
    kind: 'table',
    title: `Economic impact by component · ${LEDGERS[ledger] ?? ledger}`,
    sheet: 'Economic impact',
    columns: [
      { label: 'Component', type: 'text', width: 2.4 },
      ...VALUE_COLUMNS,
      { label: 'Quantity', type: 'number' },
      { label: 'UoM', type: 'text', width: 0.5 },
      { label: 'Notes', type: 'text', width: 2 },
    ],
    rows: [...components.flatMap(componentRows), ...total],
  };
}

async function unitNameMap(
  manager: EntityManager,
  tenantId: string,
  unitIds: readonly string[],
): Promise<Map<string, string>> {
  const rows: Array<{ id: string; name: string }> = await manager.query(
    `SELECT "id"::text AS "id", "name" FROM "units" WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[])`,
    [tenantId, unitIds],
  );
  return new Map(rows.map((r) => [r.id, r.name]));
}

function valueQuery(
  query: ValueExportQueryDto,
  view: Pick<LossValueReportQueryDto, 'groupBy' | 'metric'>,
): LossValueReportQueryDto {
  return Object.assign(new LossValueReportQueryDto(), windowOf(query), {
    productIds: query.productIds,
    ledger: query.ledger ?? 'plan',
    ...view,
  });
}

/** The Loss value report as a document: value by unit and the economic impact by component. Money only. */
async function build(
  input: BuildInput<ValueExportQueryDto>,
): Promise<BuiltReport> {
  const { manager, context, query, services, currency } = input;
  if (!input.money) throw moneyNotVisible();
  const scope = await resolveReportScope(manager, context, query);
  const ledger = query.ledger ?? 'plan';
  const [units, components, names] = await Promise.all([
    services.value.lossValue(
      context,
      valueQuery(query, { groupBy: 'unit', metric: 'margin' }),
    ),
    services.value.lossValue(
      context,
      valueQuery(query, { groupBy: 'component', metric: 'economic_impact' }),
    ),
    unitNameMap(manager, scope.tenantId, scope.unitIds),
  ]);
  const sections: ReportSection[] = [
    unitValueTable(units.data, names, { ledger, currency }),
    componentTable(components.data, ledger),
  ];
  const document = await documentOf(
    manager,
    scope,
    {
      kind: 'value',
      title: 'Loss value',
      subtitle: 'Loss value by unit and the economic impact by component',
      money: true,
    },
    { sections, responses: [units, components] },
  );
  return { document, unitIds: scope.unitIds };
}

export const VALUE_REPORT: ReportKind<ValueExportQueryDto> = {
  query: ValueExportQueryDto,
  build,
};
