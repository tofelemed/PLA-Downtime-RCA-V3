import { useState } from 'react';
import type { EffectiveTemplateMapping } from '@/api/v2/types/integration-mappings';

/**
 * The event type chosen in the mapping editor for the next version ('' = none chosen). `changed`: a choice other
 * than the override's; `toSave`: the choice, else the override's own event type (a rule edit keeps it).
 */
export function useMappingEventType(effective: EffectiveTemplateMapping | null) {
  const [eventType, setEventType] = useState('');
  const stored = effective?.override?.eventType ?? '';
  return {
    eventType,
    setEventType,
    changed: eventType !== '' && eventType !== stored,
    toSave: eventType || stored,
    reset: () => setEventType(''),
  };
}
