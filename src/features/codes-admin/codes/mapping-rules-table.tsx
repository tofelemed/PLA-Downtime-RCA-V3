import { useMemo, type ReactNode } from 'react';
import { useCodeList, useCodeMappingRules } from '@/api/v2/queries/codes-admin';
import type { CodeMappingRuleView } from '@/api/v2/types/codes-admin';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { CODE_MAPPING_RULE_KIND_LABELS, labelOf } from '@/features/ux-kit/labels';
import { OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels/event-labels';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { usePlantDates } from '../hooks/use-plant-dates';

type Column = DataTableColumn<CodeMappingRuleView>;

/** The default a mapping version sets, as a label (impact codes by their code). */
function useTargetText() {
  const impacts = useCodeList('impact-codes', { includeRetired: true });
  return (rule: CodeMappingRuleView): string => {
    if (rule.targetCodeId) return impacts.items.find((entry) => entry.id === rule.targetCodeId)?.code ?? 'Another impact code';
    const labels: Readonly<Record<string, string>> = rule.ruleKind === 'reason_to_oee' ? OEE_COMPONENT_LABELS : SCHEDULE_CLASS_LABELS;
    return labelOf(labels, rule.targetValue);
  };
}

const versionCell = (rule: CodeMappingRuleView): ReactNode => (
  <span className="inline-flex flex-wrap items-center gap-1.5" data-testid="mr-row" data-kind={rule.ruleKind} data-version={rule.version} data-target={rule.targetValue ?? rule.targetCodeId ?? ''}>
    Version {rule.version}
    {rule.inForce && <InForceBadge />}
  </span>
);

interface ColumnInput {
  target: (rule: CodeMappingRuleView) => string;
  validity: (rule: CodeMappingRuleView) => string;
  who: (rule: CodeMappingRuleView) => string;
}

/** Mapping · Version · Default · Valid · By (Ask 50.2, X-4); one stacked column below 640 px (ruling 22). */
function columnsOf({ target, validity, who }: ColumnInput, wide: boolean): Column[] {
  const kind = (rule: CodeMappingRuleView) => labelOf(CODE_MAPPING_RULE_KIND_LABELS, rule.ruleKind);
  if (!wide) {
    const cell = (rule: CodeMappingRuleView) => (
      <StackedCell lines={[{ parts: [kind(rule), target(rule)], tone: 'strong' }, { parts: [versionCell(rule)] }, { parts: [validity(rule), who(rule)], tone: 'muted' }]} />
    );
    return [{ id: 'kind', header: 'Mapping', cell }];
  }
  return [
    { id: 'kind', header: 'Mapping', cell: kind },
    { id: 'version', header: 'Version', nowrap: true, cell: versionCell },
    { id: 'target', header: 'Default', cell: target },
    { id: 'valid', header: 'Valid', nowrap: true, cell: validity },
    { id: 'by', header: 'By', cell: who },
  ];
}

/**
 * Every version of the default mappings of one reason code, grouped by mapping, newest first, 20 per page, with who
 * saved it and the server's "In force" mark. Versions are append-only: past events keep the mapping in force (T18).
 */
export function MappingRulesTable({ reasonId }: { reasonId: string }) {
  const rules = useCodeMappingRules(reasonId);
  const dates = usePlantDates();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const target = useTargetText();
  const sorted = useMemo(() => [...rules.items].sort((a, b) => a.ruleKind.localeCompare(b.ruleKind) || b.version - a.version), [rules.items]);
  const users = useUserNames(sorted.map((rule) => rule.createdBy));
  const input: ColumnInput = {
    target,
    validity: (rule) => dates.shortValidity(rule.effectiveFrom, rule.effectiveTo),
    who: (rule) => (rule.createdBy ? users.nameOf(rule.createdBy) : 'Not recorded'),
  };
  return (
    <DataTable
      caption="Default mapping history"
      columns={columnsOf(input, wide)}
      rows={sorted}
      getRowKey={(rule) => rule.id}
      status={{ isLoading: rules.isLoading, isError: rules.isError, error: rules.error, onRetry: () => void rules.refetch() }}
      empty={{ title: 'No default mappings yet', text: "The code's own defaults apply." }}
    />
  );
}
