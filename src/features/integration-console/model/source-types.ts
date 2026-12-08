import type { SourceType } from '@/api/v2/types/integrations';

const LABELS: Partial<Record<SourceType, string>> = {
  pi_web_api: 'PI Web API',
  mqtt: 'MQTT',
  kafka: 'Kafka',
  opc_ua: 'OPC UA',
  rest_import: 'REST import',
  file_import: 'File import',
  db_import: 'Database import',
  manual: 'Manual',
};

export function sourceTypeLabel(type: SourceType): string {
  return LABELS[type] ?? type;
}

/** What a stored PI Web API connection reads (P8 8.1a): the PI connector is gone, the row is kept as history, read-only. */
export const PI_RETIRED_TEXT = 'PI Web API — no longer supported. Traverse Forge reads the MQTT gateway only.';

/** The source as the list and the band name it: a stored PI Web API row says it is no longer supported. */
export function sourceTypeText(type: SourceType): string {
  return type === 'pi_web_api' ? PI_RETIRED_TEXT : sourceTypeLabel(type);
}

/** Whether the console can configure, test and run this source type: only the MQTT gateway (owner decision 13). */
export function isSourceSupported(type: SourceType): boolean {
  return type === 'mqtt';
}
