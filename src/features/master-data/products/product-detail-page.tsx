import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import type { MasterProductView } from '../api/master-data-types';
import { PRODUCTS } from '../api/record-resource';
import { useRecordDetail } from '../api/use-record-queries';
import { LifecycleActions } from '../components/lifecycle-actions';
import { MasterDataLayout } from '../components/master-data-layout';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { useRecordBack } from '../hooks/use-record-back';
import { useRecordEditor } from '../hooks/use-record-editor';
import type { RecordListLink } from '../hooks/record-save-result';
import { changedFields } from '../model/changed-fields';
import { PlantEnablementSwitch } from './plant-enablement-switch';
import { ProductBand } from './product-band';
import { ProductForm } from './product-form';
import { productChangeOf, productCreateOf, productDraftOf, validateProduct, type ProductChangeBody, type ProductCreateBody, type ProductDraft } from './product-form-model';
import { productDetailsHelp } from './product-help';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

const LIST = { to: '/master-data/products', label: 'Products' };
const EYEBROW = 'Configuration';

interface ProductEditorProps {
  product: MasterProductView | null;
  back: RecordListLink;
  /** hears whether the form holds unsaved edits (the band asks before opening another product) */
  onDirtyChange?: (dirty: boolean) => void;
}

function ProductEditor({ product, back, onDirtyChange }: ProductEditorProps) {
  const canWrite = useMasterDataWriter();
  const editor = useRecordEditor<ProductDraft, MasterProductView, ProductCreateBody, Partial<ProductChangeBody>>({
    source: PRODUCTS,
    record: product,
    initial: productDraftOf(product),
    validate: validateProduct,
    toCreate: productCreateOf,
    toChange: (draft, stored) => changedFields(productChangeOf(draft), stored),
    kind: 'Product',
    detailPath: (id) => `/master-data/products/${id}`,
    list: back,
  });
  useEffect(() => onDirtyChange?.(editor.dirty), [editor.dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  return (
    <div className="space-y-4">
      {editor.alert}
      <ProductForm
        draft={editor.draft}
        errors={editor.errors}
        onChange={editor.patch}
        onSave={() => void editor.save()}
        saving={editor.saving}
        dirty={editor.dirty}
        isNew={product === null}
        readOnly={!canWrite || product?.isActive === false}
      />
      {editor.dialog}
    </div>
  );
}

/** The Details card with Retire / Restore in its head (ruling 7). */
function ProductDetails({ product, back, onDirtyChange }: { product: MasterProductView; back: RecordListLink; onDirtyChange: (dirty: boolean) => void }) {
  const canWrite = useMasterDataWriter();
  const shared = product.availability === 'organization';
  const lifecycle = canWrite ? (
    <LifecycleActions
      source={PRODUCTS}
      id={product.id}
      retired={!product.isActive}
      kind="product"
      name={product.name}
      retireNote={`Profiles, plans and periods keep this product; it can no longer be chosen for new records${shared ? ' in any plant of the organization' : ''}.`}
    />
  ) : undefined;
  return (
    <Section framed title="Details" actions={lifecycle} help={productDetailsHelp({ shared, isNew: false })}>
      <div className="space-y-4">
        {canWrite && shared && <PlantEnablementSwitch product={product} />}
        <ProductEditor product={product} back={back} onDirtyChange={onDirtyChange} />
      </div>
    </Section>
  );
}

/**
 * `/master-data/products/new` and `/master-data/products/:productId` (page 49): the eyebrow and "Product" / "Create
 * product"; the object band naming the product (not on /new); the framed Details card.
 */
export function ProductDetailPage() {
  const { productId } = useParams<{ productId: string }>();
  const canWrite = useMasterDataWriter();
  const query = useRecordDetail<MasterProductView>(PRODUCTS, productId ?? null);
  const product = query.data ?? null;
  const back = useRecordBack(LIST, []);
  const [dirty, setDirty] = useState(false);
  if (!productId) {
    return (
      <MasterDataLayout title="Create product" eyebrow={EYEBROW} alsoAllowed={canWrite}>
        <Section framed title="Details" help={productDetailsHelp({ shared: false, isNew: true })}>
          <ProductEditor product={null} back={back} />
        </Section>
      </MasterDataLayout>
    );
  }
  const tabTitle = product ? `${codeNameLabel(product)} · Product` : 'Product';
  const body = product ? <ProductDetails key={product.id} product={product} back={back} onDirtyChange={setDirty} /> : null;
  return (
    <MasterDataLayout title="Product" eyebrow={EYEBROW} alsoAllowed={canWrite} tabTitle={tabTitle}>
      <ProductBand product={product} back={back} failed={query.isError} dirty={dirty} />
      {body ?? (query.isError ? <FriendlyErrorAlert error={query.error} onRetry={() => void query.refetch()} /> : <DataState state="loading" />)}
    </MasterDataLayout>
  );
}
