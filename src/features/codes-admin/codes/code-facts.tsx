import { Fragment, type ReactNode } from 'react';
import { useCode } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels/event-labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { usePositionText } from '../hooks/use-position-text';
import { LIBRARIES } from '../model/code-fields';
import { DEFAULTS_NOTE } from './code-editor-parts';
import { ValuationLink } from './valuation-link';

interface Fact {
  label: string;
  value: ReactNode;
}

const NOT_SET = 'Not set';
const orNotSet = (value: string | null | undefined) => (value && value.trim() !== '' ? value : NOT_SET);
const labelOr = (labels: Readonly<Record<string, string>>, value: string | null | undefined) => (value ? (labels[value] ?? value) : NOT_SET);

/** The impact code a reason code defaults to, fetched by its id, shown by code and name (never the id). */
function useImpactLabel(id: string | null | undefined): string {
  const impact = useCode('impact-codes', id ?? null);
  if (!id) return NOT_SET;
  return impact.data ? `${impact.data.code} — ${impact.data.name}` : '…';
}

/** One titled part as text: the same parts as the editor (ruling 18), no frame of its own inside the card. */
function FactsPart({ title, facts, note, testId }: { title: string; facts: readonly Fact[]; note?: string; testId: string }) {
  return (
    <section className="min-w-0 space-y-1 border-t pt-4 first:border-t-0 first:pt-0" aria-label={title} data-testid={testId}>
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[14rem_1fr]">
        {facts.map((fact) => (
          <Fragment key={fact.label}>
            <dt className="text-muted-foreground">{fact.label}</dt>
            <dd className="mb-1 whitespace-pre-line sm:mb-0">{fact.value}</dd>
          </Fragment>
        ))}
      </dl>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </section>
  );
}

function DefaultFacts({ code }: { code: CodeDetailView }) {
  const impact = useImpactLabel(code.defaults?.impactCodeId);
  const facts: Fact[] = [
    { label: 'Default OEE component', value: labelOr(OEE_COMPONENT_LABELS, code.defaults?.oeeComponent) },
    { label: 'Default schedule class', value: labelOr(SCHEDULE_CLASS_LABELS, code.defaults?.scheduleClass) },
    { label: 'Default impact code', value: impact },
  ];
  return <FactsPart title="Classification defaults" facts={facts} note={DEFAULTS_NOTE} testId="code-part-defaults" />;
}

function PositionFacts({ library, code }: { library: CodeLibraryPath; code: CodeDetailView }) {
  const position = usePositionText(library, code);
  return <FactsPart title="Position in the tree" facts={[{ label: 'Place', value: <span data-testid="code-position">{position}</span> }]} testId="code-part-position" />;
}

/** The impact code's cost per hour and valuation status, for money roles only (ruling 20). */
function ValuationFacts({ code }: { code: CodeDetailView }) {
  const { number } = useNumberFormat();
  const cost = code.costPerHour ? number(Number(code.costPerHour), 2) : NOT_SET;
  const facts: Fact[] = [
    { label: 'Cost per hour (plant currency)', value: cost },
    { label: 'Valuation', value: <ValuationLink impactCodeId={code.id} costPerHour={code.costPerHour ?? null} /> },
  ];
  return <FactsPart title="Valuation" facts={facts} testId="code-part-valuation" />;
}

/** A code's parts as text for users who cannot change it (a reader, or a retired code); no Move control (defect 1). */
export function CodeFacts({ library, code }: { library: CodeLibraryPath; code: CodeDetailView }) {
  const { canViewMoney } = useCapabilities();
  const { number } = useNumberFormat();
  const spec = LIBRARIES[library];
  const codeFacts: Fact[] = [{ label: 'Name', value: code.name }, { label: 'Description', value: orNotSet(code.description) }];
  if (spec.fields.includes('category')) codeFacts.push({ label: 'Category', value: orNotSet(code.category) });
  return (
    <div className="space-y-4" data-testid="code-facts">
      {!code.active && <p className="text-sm text-muted-foreground">This code is retired and can no longer be changed.</p>}
      <FactsPart title="Code" facts={codeFacts} testId="code-part-code" />
      {spec.fields.includes('defaults') && <DefaultFacts code={code} />}
      {spec.fields.includes('costPerHour') && canViewMoney && <ValuationFacts code={code} />}
      {spec.fields.includes('reportOrder') && <FactsPart title="Reports" facts={[{ label: 'Order in reports', value: number(code.reportOrder ?? 0) }]} testId="code-part-reports" />}
      {spec.hierarchical && <PositionFacts library={library} code={code} />}
    </div>
  );
}
