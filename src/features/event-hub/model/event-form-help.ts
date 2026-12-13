import type { FieldVocabulary } from '@/features/ux-kit/errors/field-vocabulary';

/** The form's labels for the fields a refusal names (page 31 ruling 19: the shared alert reads them). */
export const EVENT_FORM_FIELDS: FieldVocabulary = {
  unitId: { label: 'Unit' },
  startTime: { label: 'Start' },
  endTime: { label: 'End' },
  durationSeconds: { label: 'Duration' },
  reasonCodeId: { label: 'Reason code' },
  assetId: { label: 'Asset' },
  physicalType: { label: 'Type' },
  scheduleClass: { label: 'Schedule class' },
  oeeComponent: { label: 'OEE component' },
  impactMode: { label: 'Impact on production' },
  quantity: { label: 'Quantity' },
  quantityUom: { label: 'Quantity unit' },
  description: { label: 'Description' },
};
