import type { AttributeMappingBody } from '@/api/v2/queries/integration-mappings';
import type { FieldCatalogView, FieldRule } from '@/api/v2/types/integration-mappings';

/** The event types the catalog's templates book, each once and sorted (a mapping version may name one). */
export function catalogEventTypeOptions(templates: FieldCatalogView['templates']): Array<{ value: string; label: string }> {
  return [...new Set(templates.map((template) => template.eventType))].sort().map((eventType) => ({ value: eventType, label: eventType }));
}

/**
 * Body of the next override version: the changed rules and, when chosen, the template's event type ('' = keep the
 * catalog's). Naming the event type maps a template that is quarantined `unknown_template` (D13); replay follows.
 */
export function mappingSaveBody(input: { templateName: string; connectionId: string; changed: readonly FieldRule[]; eventType: string }): AttributeMappingBody {
  return {
    templateName: input.templateName,
    connectionId: input.connectionId,
    fieldRules: input.changed.map((rule) => ({ ...rule })),
    ...(input.eventType ? { eventType: input.eventType } : {}),
  };
}
