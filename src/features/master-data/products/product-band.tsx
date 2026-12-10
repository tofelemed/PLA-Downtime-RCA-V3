import { Link, useNavigate } from 'react-router-dom';
import { PRODUCT_AVAILABILITY_LABELS } from '@/features/ux-kit/labels';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import type { MasterProductView } from '../api/master-data-types';
import { PRODUCTS } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { RecordStatusBadge } from '../components/record-status-badge';
import { mayLeave } from '../hooks/may-leave';
import type { RecordListLink } from '../hooks/record-save-result';
import { AvailabilityBadge } from './availability-badge';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/** The band's way back, flat with ↗ (owner band pattern). */
const EXIT_CLASS = 'text-sm font-medium text-primary hover:underline';

export interface ProductBandProps {
  /** null while the product loads or when it cannot be read: the band stays with its way back */
  product: MasterProductView | null;
  back: RecordListLink;
  failed?: boolean;
  /** the Details form holds unsaved edits: choosing another product asks first */
  dirty?: boolean;
}

const productLabel = (product: Pick<MasterProductView, 'code' | 'name'>) => codeNameLabel(product);

function fieldText(product: MasterProductView | null, failed: boolean): string {
  if (product) return productLabel(product);
  return failed ? 'Product not loaded' : 'Loading product…';
}

/** The organization's and the plant's active products; a retired product keeps its own name in the field. */
function ProductField({ product, failed, dirty }: { product: MasterProductView | null; failed: boolean; dirty: boolean }) {
  const navigate = useNavigate();
  const lookup = useRecordLookup<MasterProductView>(PRODUCTS, { status: 'active', sort: 'code', includeOrganization: true });
  const options = lookup.items.map((entry) => ({ value: entry.id, label: productLabel(entry) }));
  const text = fieldText(product, failed);
  const open = async (id: string | undefined) => {
    if (!id || id === product?.id || !(await mayLeave(dirty))) return;
    navigate(`/master-data/products/${id}`);
  };
  return (
    <ObjectSearchSelect
      mode="single"
      label="Product"
      allLabel={text}
      selectedLabel={product ? text : undefined}
      options={options}
      selected={product ? [product.id] : []}
      onChange={(next) => void open(next[0])}
      testId="product-band-field"
    />
  );
}

/**
 * The product page's band (page 49 rulings 6, 12): the product field, its Active / Retired badge and who can use it, and
 * "Products ↗" at the far end. The two badges share one group centred on the field (UI review 49.4). Below 640 px it
 * folds to "<product> · <status> · <availability>".
 */
export function ProductBand({ product, back, failed = false, dirty = false }: ProductBandProps) {
  const facts = product ? [product.isActive ? 'Active' : 'Retired', PRODUCT_AVAILABILITY_LABELS[product.availability]] : [];
  const exit = (
    <Link to={back.to} className={EXIT_CLASS}>
      {back.label}
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Product" summary={[fieldText(product, failed), ...facts].join(' · ')} end={exit} testId="product-band">
      <ProductField product={product} failed={failed} dirty={dirty} />
      {product && (
        <span className="flex items-center gap-2 self-center" data-testid="product-band-badges">
          <RecordStatusBadge retired={!product.isActive} />
          <AvailabilityBadge value={product.availability} />
        </span>
      )}
    </PageBand>
  );
}
