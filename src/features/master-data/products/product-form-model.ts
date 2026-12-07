import type { MasterProductView, ProductAvailability } from '../api/master-data-types';
import { requiredText, textOrNull, type FieldErrors } from '../model/field-errors';

export interface ProductDraft {
  code: string;
  name: string;
  uom: string;
  description: string;
  family: string;
  spec: string;
  /** '' on a new product until someone chooses (Ask 49.2: no preselection) */
  availability: ProductAvailability | '';
}

export interface ProductChangeBody {
  code: string;
  name: string;
  uom: string | null;
  description: string | null;
  family: string | null;
  spec: string | null;
}

export interface ProductCreateBody extends ProductChangeBody {
  availability: ProductAvailability;
}

export const AVAILABILITY_REQUIRED = 'Choose who can use the product.';

/** The form's draft: a stored product as it is; a new one with no availability chosen. The legacy cost is not edited (Ask 49.1). */
export function productDraftOf(product: MasterProductView | null): ProductDraft {
  if (!product) return { code: '', name: '', uom: '', description: '', family: '', spec: '', availability: '' };
  return {
    code: product.code,
    name: product.name,
    uom: product.uom ?? '',
    description: product.description ?? '',
    family: product.family ?? '',
    spec: product.spec ?? '',
    availability: product.availability,
  };
}

export function validateProduct(draft: ProductDraft): FieldErrors {
  return {
    name: requiredText(draft.name, 'Name'),
    code: requiredText(draft.code, 'Code'),
    availability: draft.availability ? undefined : AVAILABILITY_REQUIRED,
  };
}

/** The editable fields; the legacy standard cost is no longer sent (Ask 49.1). */
export function productChangeOf(draft: ProductDraft): ProductChangeBody {
  return {
    code: draft.code.trim(),
    name: draft.name.trim(),
    uom: textOrNull(draft.uom),
    description: textOrNull(draft.description),
    family: textOrNull(draft.family),
    spec: textOrNull(draft.spec),
  };
}

/** Create sends the chosen availability and no legacy value; validation stops a Create without a choice first. */
export function productCreateOf(draft: ProductDraft): ProductCreateBody {
  if (!draft.availability) throw new Error(AVAILABILITY_REQUIRED);
  return { ...productChangeOf(draft), availability: draft.availability };
}
