import { Button } from '@/features/ux-kit/controls/button';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ActionIcon } from '@/lib/icons';
import type { MasterProductView } from '../api/master-data-types';
import { PRODUCTS } from '../api/record-resource';
import { useRecordDetail } from '../api/use-record-queries';
import { LifecycleActions } from '../components/lifecycle-actions';
import { RecordStatusBadge } from '../components/record-status-badge';
import { mayLeave } from '../hooks/may-leave';
import type { RecordListLink } from '../hooks/record-save-result';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { useRecordEditor } from '../hooks/use-record-editor';
import { changedFields } from '../model/changed-fields';
import { PlantEquipmentRecordPage } from '../plant-equipment/plant-equipment-page';
import { RecordPending } from '../plant-equipment/record-pending';
import { useEditingToggle } from '../plant-equipment/use-editing-toggle';
import { RecordFacts, type RecordFact } from '../plant-equipment/record-facts';
import { AvailabilityBadge } from './availability-badge';
import { PlantEnablementSwitch } from './plant-enablement-switch';
import { ProductForm } from './product-form';
import { productChangeOf, productCreateOf, productDraftOf, validateProduct, type ProductChangeBody, type ProductCreateBody, type ProductDraft } from './product-form-model';
import { useOrganizationName } from './use-organization-name';

const PAGE_NAME = 'Product';

interface EditorProps {
  product: MasterProductView;
  back: RecordListLink;
  onDone: () => void;
}

/** The edit form in the Details card: a save ends in a toast and the facts again; Cancel asks before dropping edits. */
function ProductEditor({ product, back, onDone }: EditorProps) {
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
  const save = async () => {
    if (await editor.save()) onDone();
  };
  const cancel = async () => {
    if (await mayLeave(editor.dirty)) onDone();
  };
  return (
    <div className="space-y-4">
      {editor.alert}
      <ProductForm draft={editor.draft} errors={editor.errors} onChange={editor.patch} onSave={() => void save()} saving={editor.saving} dirty={editor.dirty} onCancel={() => void cancel()} />
    </div>
  );
}

/** The product's facts; a shared product says whether this plant uses it (5.3a: its switch for product writers). */
function ProductFacts({ product, canWrite }: { product: MasterProductView; canWrite: boolean }) {
  const shared = product.availability === 'organization';
  const enabled: RecordFact[] = shared
    ? [{ label: 'Enabled at this plant', value: canWrite ? <PlantEnablementSwitch product={product} /> : product.enabledAtPlant ? 'Yes' : 'No' }]
    : [];
  return (
    <RecordFacts
      testId="product-facts"
      facts={[
        { label: 'Code', value: product.code, mono: true },
        { label: 'Family', value: product.family ?? '' },
        ...enabled,
        { label: 'Description', value: product.description ?? '', wide: true },
        { label: 'Spec', value: product.spec ?? '', wide: true },
      ]}
    />
  );
}

/** The Details card's one "!": why the product cannot be changed here, or that a change reaches every plant (page 49 ruling 8). */
function useNotice(product: MasterProductView, canWrite: boolean): string | null {
  const organization = useOrganizationName();
  if (!canWrite) return 'Your roles in this plant read products; master-data writers change them.';
  if (!product.isActive) return 'Retired: restore the product to change it.';
  return product.availability === 'organization' ? `Changes apply to every plant of ${organization}.` : null;
}

function ProductDetails({ product, back, editing, onDone }: EditorProps & { editing: boolean }) {
  const canWrite = useMasterDataWriter();
  const notice = useNotice(product, canWrite);
  return (
    <Section framed title="Details" titleAside={notice ? <WarnGlyph text={notice} testId="product-notice" /> : undefined} attributes={{ 'data-testid': 'product-details-card' }}>
      {editing ? <ProductEditor product={product} back={back} onDone={onDone} /> : <ProductFacts product={product} canWrite={canWrite} />}
    </Section>
  );
}

/** Retire / Restore (grey) and Edit (primary, while the facts show), top right, for master-data writers. */
function ProductActions({ product, editing, onEdit }: { product: MasterProductView; editing: boolean; onEdit: () => void }) {
  const shared = product.availability === 'organization';
  const retireNote = `Profiles, plans and periods keep this product; it can no longer be chosen for new records${shared ? ' in any plant of the organization' : ''}.`;
  return (
    <>
      <LifecycleActions source={PRODUCTS} id={product.id} retired={!product.isActive} kind="product" name={product.name} retireNote={retireNote} />
      {product.isActive && !editing && (
        <Button type="button" onClick={onEdit} data-testid="product-edit">
          <ActionIcon.edit aria-hidden="true" />
          Edit
        </Button>
      )}
    </>
  );
}

/**
 * `/master-data/products/:productId` (owner 14 Dec 2026): "Plant & equipment › <product>" with its status and who can use
 * it, Retire / Restore and Edit top right; the Details card as label + value rows (Edit turns it into the form).
 */
export function ProductRecord({ productId, back, parent }: { productId: string; back: RecordListLink; parent: RecordListLink }) {
  const canWrite = useMasterDataWriter();
  const query = useRecordDetail<MasterProductView>(PRODUCTS, productId);
  const product = query.data ?? null;
  const { editing, start, stop } = useEditingToggle(query.data?.id);
  const actions = product && canWrite ? <ProductActions product={product} editing={editing} onEdit={start} /> : undefined;
  const badges = product ? (
    <span className="inline-flex items-center gap-2" data-testid="product-badges">
      <RecordStatusBadge retired={!product.isActive} />
      <AvailabilityBadge value={product.availability} />
    </span>
  ) : undefined;
  return (
    <PlantEquipmentRecordPage title={product?.name ?? PAGE_NAME} parent={parent} tabTitle={product ? `${codeNameLabel(product)} · ${PAGE_NAME}` : PAGE_NAME} titleAside={badges} actions={actions} alsoAllowed={canWrite}>
      {product ? <ProductDetails key={product.id} product={product} back={back} editing={editing} onDone={stop} /> : <RecordPending query={query} />}
    </PlantEquipmentRecordPage>
  );
}
