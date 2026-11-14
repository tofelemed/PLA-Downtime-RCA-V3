import { EntityIcon, type AppIcon } from '@/lib/icons';
import type { MasterDataSummaryView } from '../api/master-data-types';

export interface PlantRecordTile {
  to: string;
  title: string;
  text: string;
  icon: AppIcon;
  count: keyof MasterDataSummaryView;
}

/** The plant's record lists and their active counts (`GET /v2/master-data/summary`), as the setup guide's card shows them (page 43). */
export const PLANT_TILES: readonly PlantRecordTile[] = [
  { to: '/master-data/units', title: 'Production units', text: 'Production units and lines of this plant', icon: EntityIcon.unit, count: 'units' },
  { to: '/master-data/assets', title: 'Assets', text: 'Equipment and instruments, each under a unit', icon: EntityIcon.asset, count: 'assets' },
  { to: '/master-data/products', title: 'Products', text: 'Shared by the organization or kept to this plant', icon: EntityIcon.product, count: 'products' },
];

export const RCA_TILES: readonly PlantRecordTile[] = [
  { to: '/master-data/rca/templates', title: 'RCA templates', text: 'Logic trees and the checklists they ask for', icon: EntityIcon.rcaCase, count: 'rcaTemplates' },
  { to: '/master-data/rca/causes', title: 'Cause library', text: 'Causes by category, as a tree', icon: EntityIcon.library, count: 'rcaCauses' },
  { to: '/master-data/rca/checklists', title: 'Verification checklists', text: 'Checks that confirm a fix worked', icon: EntityIcon.task, count: 'verificationChecklists' },
];
