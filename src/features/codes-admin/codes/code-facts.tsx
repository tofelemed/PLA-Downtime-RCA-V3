import { Fragment, type ReactNode } from 'react';
import { useCode } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels/event-labels';
import { Section } from '@/features/ux-kit/page-layout';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { usePlantDates } from '../hooks/use-plant-dates';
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

/** The cost code a reason code defaults to, fetched by its id, shown by code and name (never the id). */
function useImpactLabel(id: string | null | undefined): string {
  const impact = useCode('impact-codes', id ?? null);
  if (!id) return NOT_SET;
  return impact.data ? codeNameLabel(impact.data) : '…';
}

/** One framed card of label and value rows (owner 14 Dec 2026); `rule` is the card's one rule, on hover. */
function FactsCard({ title, facts, rule, testId }: { title: string; facts: readonly Fact[]; rule?: string; testId: string }) {
  return (
    <Section framed title={title} headingLevel={3} attributes={{ 'data-testid': testId }}>
      <dl className="grid gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-[10rem_minmax(0,1fr)]" title={rule}>
        {facts.map((fact) => (
          <Fragment key={fact.label}>
            <dt className="text-muted-foreground">{fact.label}</dt>
            <dd className="mb-1 min-w-0 whitespace-pre-line break-words sm:mb-0">{fact.value}</dd>
          </Fragment>
        ))}
      </dl>
    </Section>
  );
}

function DefaultFacts({ code }: { code: CodeDetailView }) {
  const impact = useImpactLabel(code.defaults?.impactCodeId);
  const facts: Fact[] = [
    { label: 'OEE component', value: labelOr(OEE_COMPONENT_LABELS, code.defaults?.oeeComponent) },
    { label: 'Schedule class', value: labelOr(SCHEDULE_CLASS_LABELS, code.defaults?.scheduleClass) },
    { label: 'Cost code', value: impact },
  ];
  return <FactsCard title="Classification defaults" facts={facts} rule={DEFAULTS_NOTE} testId="code-part-defaults" />;
}

/** The code's own facts: code, name, description, category (where the library has it), version, validity and place. */
function useCodeFacts(library: CodeLibraryPath, code: CodeDetailView): Fact[] {
  const spec = LIBRARIES[library];
  const position = usePositionText(library, code);
  const dates = usePlantDates();
  const { number } = useNumberFormat();
  const facts: Fact[] = [
    { label: 'Code', value: <span className="font-mono">{code.code}</span> },
    { label: 'Name', value: code.name },
    { label: 'Description', value: orNotSet(code.description) },
  ];
  if (spec.fields.includes('category')) facts.push({ label: 'Category', value: orNotSet(code.category) });
  facts.push({ label: 'Version', value: number(code.version) });
  if (code.effectiveTo) facts.push({ label: 'Valid until', value: dates.shortDateTime(code.effectiveTo) });
  if (spec.hierarchical) facts.push({ label: 'Place', value: <span data-testid="code-position">{position}</span> });
  return facts;
}

/**
 * A code read as label and value rows in bento cards (owner 14 Dec 2026): the code itself, its classification defaults
 * (reason codes) and its valuation (cost codes, money roles only); "Edit" at the top right changes it.
 */
export function CodeFacts({ library, code }: { library: CodeLibraryPath; code: CodeDetailView }) {
  const { canViewMoney } = useCapabilities();
  const spec = LIBRARIES[library];
  const facts = useCodeFacts(library, code);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2" data-testid="code-facts">
      <FactsCard title="Code" facts={facts} testId="code-part-code" />
      {spec.fields.includes('defaults') && <DefaultFacts code={code} />}
      {spec.fields.includes('valuation') && canViewMoney && (
        <FactsCard title="Valuation" facts={[{ label: 'Valuation', value: <ValuationLink impactCodeId={code.id} /> }]} testId="code-part-valuation" />
      )}
    </div>
  );
}
