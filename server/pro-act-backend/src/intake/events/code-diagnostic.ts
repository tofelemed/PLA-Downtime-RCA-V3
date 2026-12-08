import { FactRecord } from '../../production-event/revisions/event-facts';

/** One problem found while mapping a source record (kept with the source facts, ING04). */
export interface MappingDiagnostic extends FactRecord {
  code: string;
  field: string | null;
  message: string;
}

export function diagnostic(
  code: string,
  field: string | null,
  message: string,
): MappingDiagnostic {
  return { code, field, message };
}
