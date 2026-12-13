import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { APPROVAL_DECISIONS } from './approval-outcomes';
export class ApprovalInboxQueryDto {
  @ApiPropertyOptional({ maxLength: 1024 })
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  cursor?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
  @ApiPropertyOptional({
    description: 'Exact workflow kind returned by an inbox row',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  kind?: string;
  @ApiPropertyOptional({
    enum: ['true', 'false'],
    description:
      'Only records the caller may decide (the requester rule applied; the decision command still decides)',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  decidable?: 'true' | 'false';
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Only records of this unit, plus plant-wide records (no unit); a transfer matches either of its units',
  })
  @IsOptional()
  @IsUUID()
  unitId?: string;
}
/** The header badge's read: the list's `kind` and `decidable` filters, no page. */
export class ApprovalInboxCountQueryDto {
  @ApiPropertyOptional({
    description: 'Exact workflow kind returned by an inbox row',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  kind?: string;
  @ApiPropertyOptional({
    enum: ['true', 'false'],
    description:
      'Only records the caller may decide (the requester rule applied; the decision command still decides)',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  decidable?: 'true' | 'false';
}
export class ApprovalInboxCountView {
  @ApiProperty({
    description:
      'Records pending the caller’s approval under the same role, scope and decidable rules as the inbox list',
  })
  count: number;
}
export class ApprovalActionView {
  @ApiProperty({ enum: ['approve', 'retire', 'reject', 'return', 'activate'] })
  action: string;
  @ApiProperty({ nullable: true, type: String }) disabledReason: string | null;
}
export const CHANGE_FORMATS = [
  'text',
  'number',
  'quantity',
  'money',
  'instant',
  'date',
  'boolean',
  'duration',
] as const;
export class ApprovalChangeFieldView {
  @ApiProperty() key: string;
  @ApiProperty() label: string;
  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'Value of the approved / effective predecessor (null without one)',
  })
  before: string | null;
  @ApiProperty({ nullable: true, type: String, description: 'Pending value' })
  after: string | null;
  @ApiProperty({ nullable: true, type: String }) unit: string | null;
  @ApiProperty({ nullable: true, type: String }) currency: string | null;
  @ApiProperty({ enum: CHANGE_FORMATS }) format: string;
  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'Money values of one figure in several currencies share a group',
  })
  group: string | null;
  @ApiProperty() changed: boolean;
}
export class ApprovalChangesView {
  @ApiProperty() kind: string;
  @ApiProperty() id: string;
  @ApiProperty({
    enum: ['diff', 'full', 'compare'],
    description:
      'diff: against the approved / effective predecessor; full: no predecessor, the pending content; compare: two records side by side',
  })
  mode: string;
  @ApiProperty({ nullable: true, type: String }) beforeLabel: string | null;
  @ApiProperty() afterLabel: string;
  @ApiProperty({ type: [ApprovalChangeFieldView] })
  fields: ApprovalChangeFieldView[];
}
export class ApprovalTargetView {
  @ApiProperty({ nullable: true, type: String }) periodId: string | null;
  @ApiProperty({ nullable: true, type: String }) planId: string | null;
  @ApiProperty({ nullable: true, type: Number }) revision: number | null;
  @ApiProperty({ nullable: true, type: String }) monthKey: string | null;
  @ApiProperty({ nullable: true, type: String }) eventId: string | null;
  @ApiProperty({ nullable: true, type: String }) profileId: string | null;
}
/** Who decided a record that is no longer pending, when, how and why (page 42 Ask 42.1, owner D22). */
export class ApprovalOutcomeView {
  @ApiProperty({ enum: APPROVAL_DECISIONS }) decision: string;
  @ApiProperty({ nullable: true, type: String }) decidedBy: string | null;
  @ApiProperty({ nullable: true, type: String }) decidedByName: string | null;
  @ApiProperty({ nullable: true, type: String }) decidedAt: string | null;
  @ApiProperty({ nullable: true, type: String }) reason: string | null;
  @ApiProperty({
    description:
      'A SuperAdmin decided its own request (owner 2026-10-16); shown as the self-decision badge',
  })
  selfDecided: boolean;
}
export class ApprovalItemView {
  @ApiProperty() id: string;
  @ApiProperty() kind: string;
  @ApiProperty() kindLabel: string;
  @ApiProperty() title: string;
  @ApiProperty() summary: string;
  @ApiProperty() state: string;
  @ApiProperty({
    description:
      'When the request was made: the record’s creation, or for an RCA closure when the closure was requested',
  })
  createdAt: string;
  @ApiProperty({ nullable: true, type: String }) unitId: string | null;
  @ApiProperty({ nullable: true, type: String }) unitName: string | null;
  @ApiProperty({ nullable: true, type: String }) authorId: string | null;
  @ApiProperty({ nullable: true, type: String }) authorName: string | null;
  @ApiProperty({ type: [String] }) requiredRoles: string[];
  @ApiProperty() reviewHref: string;
  @ApiProperty({ nullable: true, type: String }) resource: string | null;
  @ApiProperty() commandId: string;
  @ApiProperty({ nullable: true, type: Number }) version: number | null;
  @ApiProperty() rowVersion: number;
  @ApiProperty() supersede: boolean;
  @ApiProperty({ type: [ApprovalActionView] }) actions: ApprovalActionView[];
  @ApiProperty({
    description:
      'Whether the caller may decide this record (role, scope and the requester rule); the decision command still decides',
  })
  canDecide: boolean;
  @ApiProperty({ nullable: true, type: String })
  decisionBlockedReason: string | null;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description:
      'What must be done on the record before it can be approved, e.g. a plan whose periods are not generated; null when nothing is missing. Approve then carries it as its disabledReason',
  })
  waitsFor?: string | null;
  @ApiProperty({
    type: ApprovalChangeFieldView,
    nullable: true,
    description:
      'The one-line change of the row (first changed field); null where the change is read on the approval page only',
  })
  headline: ApprovalChangeFieldView | null;
  @ApiProperty({ type: ApprovalTargetView }) target: ApprovalTargetView;
  @ApiProperty({
    type: ApprovalOutcomeView,
    nullable: true,
    description:
      'Null while pending (every inbox row). The record read answers a decided or withdrawn record in the caller’s approval scope with its decision; the record then has no actions',
  })
  outcome: ApprovalOutcomeView | null;
}
export class ApprovalInboxView {
  @ApiProperty({ type: [ApprovalItemView] }) items: ApprovalItemView[];
  @ApiProperty({ nullable: true, type: String }) nextCursor: string | null;
  @ApiProperty() asOf: string;
  @ApiProperty({ type: Object }) scope: { tenantId: string };
}
