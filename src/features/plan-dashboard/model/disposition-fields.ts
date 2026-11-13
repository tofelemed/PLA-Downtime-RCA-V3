import { DISPOSITION_CLASS_LABELS } from '@/features/ux-kit/disposition-labels';
import type { FieldVocabulary } from '@/features/ux-kit/errors';
import { REMEASURED_LABEL } from './disposition-help';

/** The form's words for each field the server may refuse (page 12 ruling 13): never "Lot code" or "Recovery of id". */
export const DISPOSITION_FIELDS: FieldVocabulary = {
  productId: { label: 'Product' },
  lotCode: { label: 'Lot number' },
  dispositionClass: { label: 'Disposition', values: DISPOSITION_CLASS_LABELS },
  quantity: { label: 'Quantity' },
  uom: { label: 'Unit' },
  productionStart: { label: 'Produced from' },
  productionEnd: { label: 'Produced to' },
  labReleasedAt: { label: 'Lab released' },
  evidenceRef: { label: 'Evidence' },
  reason: { label: 'Note' },
  recoveryOfId: { label: 'Recovers' },
  remeasured: { label: REMEASURED_LABEL },
  supersedesId: { label: 'Corrected disposition' },
};
