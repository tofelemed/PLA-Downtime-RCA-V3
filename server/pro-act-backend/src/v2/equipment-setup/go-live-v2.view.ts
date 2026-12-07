import { ApiProperty } from '@nestjs/swagger';
import { ReadinessCheckView } from './readiness-v2.view';

export class GoLiveStateView {
  @ApiProperty({ format: 'date-time' }) from: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) by:
    | string
    | null;
  @ApiProperty({
    enum: ['gate', 'migration'],
    description: '`migration`: live before the go-live gate (checks not run)',
  })
  basis: 'gate' | 'migration';
}

/** `GET /v2/equipment-setup/go-live` (7.8): the gate over [from, from + 31 d), and the unit's live state. */
export class GoLiveCheckV2View {
  @ApiProperty({ format: 'uuid' }) unitId: string;
  @ApiProperty({ format: 'date-time' }) from: string;
  @ApiProperty({ type: GoLiveStateView, nullable: true })
  live: GoLiveStateView | null;
  @ApiProperty() passed: boolean;
  @ApiProperty({ type: [ReadinessCheckView] }) failing: ReadinessCheckView[];
  @ApiProperty({ type: [ReadinessCheckView] }) checks: ReadinessCheckView[];
}
