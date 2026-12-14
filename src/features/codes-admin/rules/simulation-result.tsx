import { Fragment } from 'react';
import { useNavigate } from 'react-router-dom';
import type { RuleSimulationView, RulesSchemaView } from '@/api/v2/types/rules';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { SIMULATION_INFO } from '../model/rules-help';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { humanize } from '@/features/ux-kit/labels/humanize';
import { usePlantDates } from '../hooks/use-plant-dates';
import { useRuleValueText } from '../hooks/use-rule-value-text';
import type { ValueText } from '../model/rule-describe';
import { type NumberFormat, useNumberFormat } from '@/features/ux-kit/use-number-format';
import { plural } from '@/features/ux-kit/format/plural';

type Distribution = RuleSimulationView['fields'][string];
type Sample = RuleSimulationView['samples'][number];

interface FieldRow {
  field: string;
  distribution: Distribution;
}

const countsText = (field: string, record: Record<string, number>, valueText: ValueText, number: NumberFormat['number']) =>
  Object.entries(record)
    .map(([value, count]) => `${value === 'null' ? 'Not set' : valueText(field, value)}: ${number(count)}`)
    .join(', ') || 'None';

function fieldLabel(schema: RulesSchemaView, field: string): string {
  return schema.kinds.flatMap((kind) => kind.sets).find((entry) => entry.field === field)?.label ?? schema.fields.find((entry) => entry.name === field)?.label ?? humanize(field);
}

/** The run's notices as one "!" (owner 13 Dec 2026: one per card): a cut sample, unfinished evaluations, the caveat. */
function noticesOf(result: RuleSimulationView, number: NumberFormat['number']): string[] {
  return [
    ...(result.truncated ? ['Only the latest events were evaluated (sample limit).'] : []),
    ...(result.budgetExceeded > 0 ? [`${plural(result.budgetExceeded, 'evaluation was', 'evaluations were', number)} too complex to finish and did not match.`] : []),
    SIMULATION_INFO,
  ];
}

function sampleColumnsOf(schema: RulesSchemaView, valueText: ValueText, shortDateTime: (iso: string) => string): Array<DataTableColumn<Sample>> {
  return [
    { id: 'start', header: 'Event start', nowrap: true, cell: (sample) => <span data-testid="sim-sample">{shortDateTime(sample.startTime)}</span> },
    {
      id: 'changes',
      header: 'Would change',
      cell: (sample) =>
        sample.changes.map((change) => `${fieldLabel(schema, change.field)}: ${change.before === null ? 'Not set' : valueText(change.field, change.before)} → ${valueText(change.field, change.after)}`).join('; ') || 'No change',
    },
    { id: 'flags', header: 'Flags', cell: (sample) => sample.flags.join(', ') || 'None' },
  ];
}

/**
 * A recorded simulation run as the server returned it (counts and diffs are never computed here), as the framed
 * "Result" card (owner 14 Dec 2026): the counts as label and value rows, the field values before and after, the sample
 * events (a row opens its event); the notices are the card's one "!".
 */
export function SimulationResult({ result, schema }: { result: RuleSimulationView; schema: RulesSchemaView }) {
  const { number } = useNumberFormat();
  const dates = usePlantDates();
  const navigate = useNavigate();
  const valueText = useRuleValueText(schema);
  const fieldRows: FieldRow[] = Object.entries(result.fields).map(([field, distribution]) => ({ field, distribution }));
  const fieldColumns: Array<DataTableColumn<FieldRow>> = [
    { id: 'field', header: 'Field', cell: (row) => <span data-testid="sim-field" data-field={row.field}>{fieldLabel(schema, row.field)}</span> },
    { id: 'before', header: 'Before', cell: (row) => countsText(row.field, row.distribution.before, valueText, number) },
    { id: 'after', header: 'After', cell: (row) => countsText(row.field, row.distribution.after, valueText, number) },
  ];
  const facts: Array<[string, string]> = [
    ['Definition', result.version === null ? 'Draft' : `Version ${number(result.version)}`],
    ['Window', dates.shortValidity(result.scope.from, result.scope.to)],
    ['Evaluated', number(result.evaluated)],
    ['Matched', number(result.matched)],
    ['Would change', number(result.changed)],
    ...(Object.keys(result.flags).length > 0 ? [['Flags', Object.entries(result.flags).map(([flag, count]) => `${flag}: ${number(count)}`).join(', ')] as [string, string]] : []),
  ];
  return (
    <Section framed title="Result" titleAside={<WarnGlyph text={noticesOf(result, number)} />}>
      <div className="space-y-4 text-[13px]" data-testid="sim-result" data-evaluated={result.evaluated} data-matched={result.matched} data-changed={result.changed} data-version={result.version ?? 'draft'}>
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[8rem_minmax(0,1fr)]">
          {facts.map(([label, value]) => (
            <Fragment key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </Fragment>
          ))}
        </dl>
        {fieldRows.length > 0 && <DataTable caption="Field values before and after" columns={fieldColumns} rows={fieldRows} getRowKey={(row) => row.field} pager="none" density="compact" />}
        {result.samples.length > 0 && (
          <DataTable
            caption="Sample events"
            columns={sampleColumnsOf(schema, valueText, dates.shortDateTime)}
            rows={result.samples}
            getRowKey={(sample) => sample.eventId}
            onRowClick={(sample) => navigate(`/events/${sample.eventId}`)}
            rowLabel={(sample) => `Open the event of ${dates.shortDateTime(sample.startTime)}`}
            density="compact"
          />
        )}
      </div>
    </Section>
  );
}
