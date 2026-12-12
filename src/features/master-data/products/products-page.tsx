import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { MasterProductView } from '../api/master-data-types';
import { PRODUCTS } from '../api/record-resource';
import { usePrefetchRecord, useRecordPage } from '../api/use-record-queries';
import { ListBand } from '../components/list-band';
import { MasterDataLayout } from '../components/master-data-layout';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { productColumns } from './product-columns';
import { productListHelp } from './product-help';

function AddProduct() {
  return (
    <Button asChild>
      <Link to="/master-data/products/new">
        <ActionIcon.add aria-hidden="true" className="mr-2 h-4 w-4" />
        Add product
      </Link>
    </Button>
  );
}

/**
 * `/master-data/products` (page 49): the band (search, status, sort; in the URL), then one framed card with "Add product"
 * and the organization's shared products plus this plant's own, 20 per keyset page. Master-data administrators and the
 * server's master-data writers (manager approvers, Ask 47.2) open it.
 */
export function ProductsPage() {
  const navigate = useNavigate();
  const { filters, update } = useListFilters();
  const canWrite = useMasterDataWriter();
  const products = useRecordPage<MasterProductView>(PRODUCTS, { ...listQueryOf(filters), includeOrganization: true });
  const prefetch = usePrefetchRecord(PRODUCTS);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const columns = productColumns({ showStatus: filters.status === 'all', wide, prefetch });
  return (
    <MasterDataLayout title="Products" eyebrow="Configuration" alsoAllowed={canWrite}>
      <ListBand label="Products scope" filters={filters} onChange={update} searchLabel="Search products" />
      <Section framed titleHidden title="Products" actions={canWrite ? <AddProduct /> : undefined} help={productListHelp()} attributes={{ 'data-testid': 'products-card' }}>
        <DataTable
          caption="Products"
          columns={columns}
          rows={products.rows}
          getRowKey={(product) => product.id}
          onRowClick={(product) => navigate(`/master-data/products/${product.id}`)}
          rowsHaveLink
          pager={products.pager}
          status={products.status}
          empty={{ title: 'No products', text: filters.q ? 'No product matches the search.' : 'No product with this status yet.' }}
        />
      </Section>
    </MasterDataLayout>
  );
}
