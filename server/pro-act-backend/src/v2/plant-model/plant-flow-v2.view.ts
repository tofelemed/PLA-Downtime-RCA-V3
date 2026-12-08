import { ApiProperty } from '@nestjs/swagger';
import { BufferLevelRecord } from '../../plant-model/entities/buffer-level.entity';
import {
  FLOW_ROUTE_ROLES,
  PlantFlowRoute,
} from '../../plant-model/entities/plant-flow-route.entity';
import {
  decimalText,
  VersionFields,
  versionFields,
} from '../profiles/profile-v2.view';

const decimalOrNull = (value: string | null) =>
  value === null ? null : decimalText(value);

const TEXT_OR_NULL = { type: String, nullable: true } as const;
const DECIMAL_OR_NULL = {
  ...TEXT_OR_NULL,
  description: 'decimal string; null = not set',
} as const;

/** One version of a material-flow route (SME E2); decimals as strings (API03); a Swagger class (P7 review part 2 M5). */
export class FlowRouteV2View extends VersionFields {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) fromUnitId: string;
  @ApiProperty({ format: 'uuid' }) toUnitId: string;
  @ApiProperty({ enum: FLOW_ROUTE_ROLES }) routeRole: string;
  @ApiProperty(TEXT_OR_NULL) bufferName: string | null;
  @ApiProperty(DECIMAL_OR_NULL) usableInventory: string | null;
  @ApiProperty(DECIMAL_OR_NULL) minOperatingLevel: string | null;
  @ApiProperty(DECIMAL_OR_NULL) maxOperatingLevel: string | null;
  @ApiProperty(TEXT_OR_NULL) inventoryUom: string | null;
  @ApiProperty(DECIMAL_OR_NULL) drawRatePerHour: string | null;
  // F04 (7.7b)
  @ApiProperty({
    ...TEXT_OR_NULL,
    example: '0.5',
    description:
      "share of the downstream unit's supply, (0, 1]; null = a required feed",
  })
  feedShare: string | null;
  // F05 (7.7b)
  @ApiProperty({
    ...TEXT_OR_NULL,
    description:
      'buffer refill rate per hour; null = not set (stored routes keep the full cover per stop)',
  })
  refillRatePerHour: string | null;
  @ApiProperty(TEXT_OR_NULL) notes: string | null;
}

export function toFlowRouteView(row: PlantFlowRoute): FlowRouteV2View {
  return {
    id: row.id,
    fromUnitId: row.fromUnitId,
    toUnitId: row.toUnitId,
    routeRole: row.routeRole,
    bufferName: row.bufferName,
    usableInventory: decimalOrNull(row.usableInventory),
    minOperatingLevel: decimalOrNull(row.minOperatingLevel),
    maxOperatingLevel: decimalOrNull(row.maxOperatingLevel),
    inventoryUom: row.inventoryUom,
    drawRatePerHour: decimalOrNull(row.drawRatePerHour),
    feedShare: decimalOrNull(row.feedShare),
    refillRatePerHour: decimalOrNull(row.refillRatePerHour),
    notes: row.notes,
    ...versionFields(row),
  };
}

/** One recorded buffer level (SME E2). */
export interface BufferLevelV2View {
  id: string;
  fromUnitId: string;
  toUnitId: string;
  observedAt: string;
  level: string;
  uom: string;
  source: string;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
}

export function toBufferLevelView(row: BufferLevelRecord): BufferLevelV2View {
  return {
    id: row.id,
    fromUnitId: row.fromUnitId,
    toUnitId: row.toUnitId,
    observedAt: row.observedAt.toISOString(),
    level: decimalText(row.level),
    uom: row.uom,
    source: row.source,
    notes: row.notes,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  };
}
