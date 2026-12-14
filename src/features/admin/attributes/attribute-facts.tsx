import type { ReactNode } from 'react';
import type { AttributeDefinitionView } from '@/api/v2/types/administration';
import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { ATTRIBUTE_DATA_TYPE_LABELS, ATTRIBUTE_ENTITY_LABELS, ATTRIBUTE_SCOPE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { hasRules } from './attribute-fields';
import type { AttributeFormValues } from './attribute-form-model';

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

/** The field's facts: level, internal name, type, display name, help text (and where it applies, once stored). */
export function fieldFacts(values: AttributeFormValues, scope?: string): RecordFact[] {
  return [
    { label: 'Hierarchy level', value: labelOf(ATTRIBUTE_ENTITY_LABELS, values.entityType) },
    { label: 'Internal name', value: values.name, mono: true },
    { label: 'Type of value', value: labelOf(ATTRIBUTE_DATA_TYPE_LABELS, values.dataType) },
    { label: 'Display name', value: values.displayName.trim() },
    ...(scope ? [{ label: 'Applies to', value: labelOf(ATTRIBUTE_SCOPE_LABELS, scope) }] : []),
    { label: 'Help text', value: values.description.trim() },
  ];
}

/** The value's facts: default, position, required, in use. */
export function valueFacts(values: AttributeFormValues): RecordFact[] {
  return [
    { label: 'Default value', value: values.defaultValue },
    { label: 'Position', value: values.displayOrder.trim() },
    { label: 'Required', value: yesNo(values.isRequired) },
    { label: 'In use', value: yesNo(values.isActive) },
  ];
}

/** The rule facts of a type that has rules (text length / pattern, number limits, choices); none otherwise. */
export function ruleFacts(values: AttributeFormValues): RecordFact[] {
  if (values.dataType === 'string') {
    return [
      { label: 'Shortest length', value: values.minLength.trim() },
      { label: 'Longest length', value: values.maxLength.trim() },
      { label: 'Pattern', value: values.pattern.trim(), mono: true },
    ];
  }
  if (values.dataType === 'number') return [{ label: 'Smallest value', value: values.minValue.trim() }, { label: 'Largest value', value: values.maxValue.trim() }];
  if (values.dataType === 'select') return [{ label: 'Choices', value: values.options.split('\n').map((line) => line.trim()).filter(Boolean).join(', '), wide: true }];
  return [];
}

interface FactsCardsProps {
  view: AttributeDefinitionView;
  values: AttributeFormValues;
  /** the Field card's one "!" (a shared definition) */
  notice?: ReactNode;
}

/**
 * The attribute's facts as label + value cards (owner 14 Dec 2026): Field and Value side by side from 1024 px, Rules
 * across the row for a type that has rules; an empty fact reads "Not set".
 */
export function AttributeFactsCards({ view, values, notice }: FactsCardsProps) {
  const rules = hasRules(values.dataType) ? ruleFacts(values) : [];
  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-2" data-testid="attribute-facts">
      <Section framed title="Field" notices={notice} attributes={{ 'data-testid': 'attribute-field-card' }}>
        <RecordFacts facts={fieldFacts(values, view.scope)} oneColumn />
      </Section>
      <Section framed title="Value" attributes={{ 'data-testid': 'attribute-value-card' }}>
        <RecordFacts facts={valueFacts(values)} oneColumn />
      </Section>
      {rules.length > 0 && (
        <div className="lg:col-span-2">
          <Section framed title="Rules" attributes={{ 'data-testid': 'attribute-rules-card' }}>
            <RecordFacts facts={rules} />
          </Section>
        </div>
      )}
    </div>
  );
}
