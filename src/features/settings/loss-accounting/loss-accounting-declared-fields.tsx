import { useProducts } from '@/api/v2/queries/profiles';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { Input } from '@/features/ux-kit/controls/input';
import { Switch } from '@/components/ui/switch';
import { Field } from '@/features/integration-console/components/field';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { TARGET_OPTIONS, type LossAccountingFormErrors, type LossAccountingFormValues } from './loss-accounting-model';

const MAX_TOLERANCE = 1_000_000;
const PRODUCT_HINT = 'Product the declared figures are booked to when the unit runs several products and no plan covers the day';
const TOLERANCE_HINT = 'How far target − actual may differ from the declared shortfall, in the event’s unit';

export interface DeclaredFieldsProps {
  values: LossAccountingFormValues;
  errors: LossAccountingFormErrors;
  set: <K extends keyof LossAccountingFormValues>(key: K, value: LossAccountingFormValues[K]) => void;
}

/** A declared plant's regime: target, accounting product, identity tolerance, stops cross-check; field hints on hover (owner 14 Dec 2026). */
export function DeclaredFields({ values, errors, set }: DeclaredFieldsProps) {
  const products = useProducts();
  const productOptions = flattenPages(products.data?.pages).map((product) => ({ value: product.id, label: codeNameLabel(product) }));
  return (
    <>
      <Field id="loss-target" label="Target">
        <NativeSelect id="loss-target" testId="loss-target" size="form" value={values.targetSource} onChange={(v) => set('targetSource', v === 'plan' ? 'plan' : 'declared')} options={TARGET_OPTIONS} />
      </Field>
      <Field id="loss-product" label={<span title={PRODUCT_HINT}>Accounting product</span>}>
        <NativeSelect id="loss-product" testId="loss-product" size="form" value={values.accountingProductId} onChange={(v) => set('accountingProductId', v)} options={productOptions} placeholder="None" />
      </Field>
      <Field id="loss-tolerance" label={<span title={TOLERANCE_HINT}>Identity tolerance (t)</span>} error={errors.identityTolerance}>
        <Input id="loss-tolerance" className="w-32" type="number" min={0} max={MAX_TOLERANCE} step="any" value={values.identityTolerance} onChange={(e) => set('identityTolerance', e.target.value)} data-testid="loss-tolerance" />
      </Field>
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <Switch checked={values.stopsCrossCheck} onCheckedChange={(on) => set('stopsCrossCheck', on)} data-testid="loss-cross-check" />
        Stops cross-check
      </label>
    </>
  );
}
