import { Unit } from '../../unit/unit.entity';
import { SiteNameOf } from '../sites/site-references';

/**
 * `GET /api/v2/units` item and `GET /api/v2/units/{id}`: what a unit picker needs (plan 3.2) plus the master
 * data the v2 master-data screens edit. A unit carries no unit of measure, capacity or cycle time: the
 * quantity unit and the rates belong to its production profiles (6.4c, K7).
 */
export interface UnitV2View {
  id: string;
  code: string;
  name: string;
  /** null = the tenant's default site (plan 2.1) */
  siteId: string | null;
  /** name of the unit's site (the default site's for `siteId` null); null when the plant has no site yet */
  siteName: string | null;
  description: string | null;
  /** null while the unit is active */
  retiredAt: string | null;
  /** F01 (5.7a): the unit's losses count in plant totals */
  countsInPlantTotal: boolean;
  rowVersion: number;
  createdAt: string;
  updatedAt: string;
}

export function toUnitView(unit: Unit, siteName: SiteNameOf): UnitV2View {
  return {
    id: unit.id,
    code: unit.code,
    name: unit.name,
    siteId: unit.siteId ?? null,
    siteName: siteName(unit.siteId),
    description: unit.description ?? null,
    retiredAt: unit.retiredAt ? unit.retiredAt.toISOString() : null,
    countsInPlantTotal: unit.countsInPlantTotal,
    rowVersion: unit.rowVersion,
    createdAt: unit.createdAt.toISOString(),
    updatedAt: unit.updatedAt.toISOString(),
  };
}
