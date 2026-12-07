import type { EffectiveTemplateMapping, FieldCatalogView } from '@/api/v2/types/integration-mappings';
import { NativeSelect } from '../components/native-select';
import { catalogEventTypeOptions } from '../model/mapping-event-type';

export interface MappingEventTypeFieldProps {
  /** the template's mapping in force (its event type null: none, its frames are quarantined `unknown_template`) */
  effective: EffectiveTemplateMapping | null;
  catalog: FieldCatalogView | undefined;
  value: string;
  onChange: (value: string) => void;
}

/** The event type of the template for the next mapping version: a catalog event type, or keep the current one. */
export function MappingEventTypeField({ effective, catalog, value, onChange }: MappingEventTypeFieldProps) {
  const current = effective?.eventType ?? null;
  return (
    <div className="w-64">
      <label htmlFor="mapping-event-type" className="mb-1 block text-xs text-muted-foreground">
        Event type of this template
      </label>
      <NativeSelect
        id="mapping-event-type"
        testId="mapping-event-type"
        value={value}
        onChange={onChange}
        placeholder={current ? `Keep ${current}` : 'Choose an event type'}
        options={catalogEventTypeOptions(catalog?.templates ?? [])}
      />
    </div>
  );
}
