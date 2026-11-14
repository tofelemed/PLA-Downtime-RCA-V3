import { useProducts } from '@/api/v2/queries/profiles';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Field } from '@/features/integration-console/components/field';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { TARGET_OPTIONS, type LossAccountingFormErrors, type LossAccountingFormValues } from './loss-accounting-model';

const MAX_TOLERANCE = 1_000_000;
const PRODUCT_HINT = 'Product the declared figures are booked to when the unit runs several products and no plan covers the day';

export interface DeclaredFieldsProps {
  values: LossAccountingFormValues;
  errors: LossAccountingFormErrors;
  set: <K extends keyof LossAccountingFormValues>(key: K, value: LossAccountingFormValues[K]) => void;
}

/** A declared plant's regime: target, accounting unit and product, identity tolerance, stops cross-check (40 px). */
export function DeclaredFields({ values, errors, set }: DeclaredFieldsProps) {
  const units = useUnits();
  const products = useProducts();
  const unitOptions = flattenPages(units.data?.pages).map((unit) => ({ value: unit.id, label: unit.name }));
  const productOptions = flattenPages(products.data?.pages).map((product) => ({ value: product.id, label: `${product.code} ${product.name}` }));
  return (
    <>
      <Field id="loss-target" label="Target">
        <NativeSelect id="loss-target" testId="loss-target" size="form" value={values.targetSource} onChange={(v) => set('targetSource', v === 'plan' ? 'plan' : 'declared')} options={TARGET_OPTIONS} />
      </Field>
      <Field id="loss-unit" label="Accounting unit" required error={errors.accountingUnitId} hint="The unit whose OT production loss event is accounted">
        <NativeSelect id="loss-unit" testId="loss-unit" size="form" value={values.accountingUnitId} onChange={(v) => set('accountingUnitId', v)} options={unitOptions} placeholder="Choose a unit" />
      </Field>
      <Field id="loss-product" label="Accounting product" hint={PRODUCT_HINT}>
        <NativeSelect id="loss-product" testId="loss-product" size="form" value={values.accountingProductId} onChange={(v) => set('accountingProductId', v)} options={productOptions} placeholder="None" />
      </Field>
      <Field id="loss-tolerance" label="Identity tolerance (t)" error={errors.identityTolerance} hint="How far target − actual may differ from the declared shortfall, in the event's unit">
        <Input id="loss-tolerance" className="h-10" type="number" min={0} max={MAX_TOLERANCE} step="any" value={values.identityTolerance} onChange={(e) => set('identityTolerance', e.target.value)} data-testid="loss-tolerance" />
      </Field>
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <Switch checked={values.stopsCrossCheck} onCheckedChange={(on) => set('stopsCrossCheck', on)} data-testid="loss-cross-check" />
        Stops cross-check
      </label>
    </>
  );
}
