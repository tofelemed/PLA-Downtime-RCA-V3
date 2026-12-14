import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { MasterProductView } from '../api/master-data-types';
import { PRODUCTS } from '../api/record-resource';
import { useRecordPage } from '../api/use-record-queries';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { ListFilterFields } from '../plant-equipment/list-filters';
import { PlantEquipmentPage } from '../plant-equipment/plant-equipment-page';
import { productColumns } from './product-columns';

/** "New product" at the right end of the products card head (small, primary, master-data writers). */
function NewProduct() {
  return (
    <Button asChild size="sm">
      <Link to="/master-data/products/new">
        <ActionIcon.add aria-hidden="true" />
        New product
      </Link>
    </Button>
  );
}

/**
 * `/master-data/products` (Configuration › Plant & equipment › Products, owner 14 Dec 2026): the tabs top right; one
 * card whose head holds its three filters on the left (search, status, sort; in the URL) and "New product" at the right
 * end; the organization's shared products plus this plant's own, 20 per keyset page, the whole row opening the product. Master-data administrators and
 * the server's master-data writers (manager approvers, Ask 47.2) open it.
 */
export function ProductsPage() {
  const navigate = useNavigate();
  const { filters, update } = useListFilters();
  const canWrite = useMasterDataWriter();
  const products = useRecordPage<MasterProductView>(PRODUCTS, { ...listQueryOf(filters), includeOrganization: true });
  const wide = useMediaQuery('(min-width: 640px)', true);
  const columns = productColumns({ showStatus: filters.status === 'all', wide });
  const filterFields = <ListFilterFields label="Products filters" filters={filters} onChange={update} searchLabel="Search products" testId="products-band" />;
  return (
    <PlantEquipmentPage alsoAllowed={canWrite}>
      <Section framed title="Products" titleAside={filterFields} actions={canWrite ? <NewProduct /> : undefined} attributes={{ 'data-testid': 'products-card' }}>
        <DataTable
          caption="Products"
          columns={columns}
          rows={products.rows}
          getRowKey={(product) => product.id}
          onRowClick={(product) => navigate(`/master-data/products/${product.id}`)}
          rowLabel={(product) => `Open product ${product.name}`}
          pager={products.pager}
          status={products.status}
          empty={{ title: 'No products', text: filters.q ? 'No product matches the search.' : 'No product with this status yet.' }}
        />
      </Section>
    </PlantEquipmentPage>
  );
}
