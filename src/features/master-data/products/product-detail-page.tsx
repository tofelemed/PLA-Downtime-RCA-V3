import { useNavigate, useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { StepForm, useSteps } from '@/features/ux-kit/step-form';
import type { MasterProductView } from '../api/master-data-types';
import { PRODUCTS } from '../api/record-resource';
import type { RecordListLink } from '../hooks/record-save-result';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { useRecordBack } from '../hooks/use-record-back';
import { refusedOutcome, stepOfFields, useCreatedOutcome } from '../plant-equipment/create-outcome';
import { PlantEquipmentRecordPage, recordParentOf } from '../plant-equipment/plant-equipment-page';
import { useStepCreate } from '../plant-equipment/use-step-create';
import { PRODUCT_STEP_FIELDS, productCreateSteps } from './product-create-steps';
import { productCreateOf, productDraftOf, validateProduct, type ProductCreateBody, type ProductDraft } from './product-form-model';
import { ProductRecord } from './product-record';

const LIST = { to: '/master-data/products', label: 'Products' };
const productPath = (id: string) => `/master-data/products/${id}`;

/**
 * `/master-data/products/new` (owner 14 Dec 2026): a step form — identity, who can use it (none preselected, Ask 49.2),
 * description and spec, review — then the success screen (View product, the next setup page, Add another, the way back)
 * or the failure screen. The body is the create body as before.
 */
function NewProductForm({ back }: { back: RecordListLink }) {
  const navigate = useNavigate();
  const form = useStepCreate<ProductDraft, MasterProductView, ProductCreateBody>({ source: PRODUCTS, initial: productDraftOf(null), validate: validateProduct, toCreate: productCreateOf });
  const steps = productCreateSteps(form);
  const state = useSteps(steps.length);
  const addAnother = () => {
    form.addAnother();
    state.goTo(0);
  };
  const backToForm = () => {
    form.clearFailure();
    state.goTo(stepOfFields(PRODUCT_STEP_FIELDS, steps.map((step) => step.key), form.errors));
  };
  const created = useCreatedOutcome({ source: PRODUCTS, kind: 'Product', created: form.created, detailPath: productPath, list: back, onAddAnother: addAnother });
  const cancel = async () => {
    if (await form.confirmLeave()) navigate(back.to);
  };
  return (
    <StepForm
      testId="product-form"
      steps={steps}
      state={state}
      submitLabel="Create product"
      onSubmit={() => void form.save()}
      submitting={form.saving}
      onCancel={() => void cancel()}
      outcome={created ?? refusedOutcome(form.failure, 'Product', backToForm)}
    />
  );
}

/** "Plant & equipment › New product" for master-data writers; anyone else who opens the address reads why not. */
function NewProductPage({ back, parent }: { back: RecordListLink; parent: RecordListLink }) {
  const canWrite = useMasterDataWriter();
  return (
    <PlantEquipmentRecordPage title="New product" parent={parent} alsoAllowed={canWrite}>
      {canWrite ? <NewProductForm back={back} /> : <DataState state="no-permission" detail="Your roles in this plant read products; master-data writers add them." />}
    </PlantEquipmentRecordPage>
  );
}

/** `/master-data/products/new` and `/master-data/products/:productId` (Configuration › Plant & equipment). */
export function ProductDetailPage() {
  const { productId } = useParams<{ productId: string }>();
  const back = useRecordBack(LIST, []);
  const parent = recordParentOf(back, LIST);
  if (!productId) return <NewProductPage back={back} parent={parent} />;
  return <ProductRecord productId={productId} back={back} parent={parent} />;
}
