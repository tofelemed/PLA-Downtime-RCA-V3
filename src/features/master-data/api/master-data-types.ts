/**
 * v2 master-data views (backend `src/v2/units|assets|products|rca-settings|master-data`). Decimals are strings,
 * times ISO UTC; `rowVersion` is the If-Match revision of a change.
 */
export type RecordStatusFilter = 'active' | 'retired' | 'all';
export type MasterDataSort = 'code' | '-code' | 'name' | '-name' | 'createdAt' | '-createdAt';

export interface MasterDataListFilters {
  q?: string;
  status?: RecordStatusFilter;
  sort?: MasterDataSort;
}

interface Revisioned {
  id: string;
  rowVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface MasterUnitView extends Revisioned {
  code: string;
  name: string;
  /** null = the plant's default site */
  siteId: string | null;
  /** name of the unit's site (the default site's when `siteId` is null); null while the plant has no site */
  siteName?: string | null;
  description: string | null;
  retiredAt: string | null;
  /** live since (7.8 go-live gate); null = not live */
  liveFrom: string | null;
  /** who marked it live; null for the migration backfill */
  liveBy: string | null;
  /** `migration`: live before the go-live gate (checks not run); null = not live */
  liveBasis: 'gate' | 'migration' | null;
  /** F01 (5.7a): the unit's losses count in plant totals (absent from older servers = counted) */
  countsInPlantTotal?: boolean;
}

export interface MasterAssetView extends Revisioned {
  code: string;
  name: string;
  unitId: string;
  description: string | null;
  assetType: string | null;
  manufacturer: string | null;
  model: string | null;
  serialNumber: string | null;
  criticality: string | null;
  status: string | null;
  location: string | null;
  retiredAt: string | null;
}

export type ProductAvailability = 'organization' | 'plant';

export interface MasterProductView extends Revisioned {
  code: string;
  name: string;
  isActive: boolean;
  description: string | null;
  availability: ProductAvailability;
  /** grade family of the organisation catalogue (5.3a) */
  family: string | null;
  /** grade specification text (5.3a) */
  spec: string | null;
  /** the acting plant may use it in profiles and plans: its own product or an organisation grade it enabled */
  enabledAtPlant: boolean;
}

export type CauseCategory = 'Equipment' | 'Process' | 'Material' | 'Personnel' | 'Environment' | 'Method';

export interface LogicTreeNode {
  id: string;
  name: string;
  code: string;
  category: CauseCategory;
  description?: string;
  note?: string;
  finding?: boolean;
  children?: LogicTreeNode[];
}

export interface RcaTemplateView extends Revisioned {
  name: string;
  category: string | null;
  description: string | null;
  isActive: boolean;
  nodeCount: number;
  checklistIds: string[];
  logicTree?: LogicTreeNode[];
}

export interface RcaCauseView extends Revisioned {
  code: string;
  name: string;
  description: string | null;
  category: CauseCategory | null;
  parentId: string | null;
  isActive: boolean;
  activeChildren: number;
}

export interface VerificationChecklistView extends Revisioned {
  code: string;
  name: string;
  description: string | null;
  color: string | null;
  items: string[];
  isActive: boolean;
}

export interface MasterDataSummaryView {
  units: number;
  assets: number;
  products: number;
  rcaTemplates: number;
  rcaCauses: number;
  verificationChecklists: number;
}
