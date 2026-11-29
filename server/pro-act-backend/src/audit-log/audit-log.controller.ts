import { ReadOnlyAllowed } from '../auth/decorators/read-only-allowed.decorator';
import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  ForbiddenException,
} from '@nestjs/common';
import { auditListLimit, AuditLogService } from './audit-log.service';
import { AuditLog } from './audit-log.entity';
import {
  ApiBody,
  ApiTags,
  ApiBearerAuth,
  ApiResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';
import { CreateAuditLogDto } from './dto/create-audit-log.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { SkipAudit } from './skip-audit.decorator';
import { AUDIT_READERS } from './audit-roles';
import { Ctx } from '../common/context/ctx.decorator';
import { RequestContext } from '../common/context/request-context';
import { findOrThrow } from '../common/helpers/find-or-throw';

/**
 * The request log (v1, kept for e2e and persona specs): read and append only. Page 63 Ask 63.3 (owner D24) retired
 * the SuperAdmin edit and delete routes; only the retention job removes entries older than the retention period.
 */
@ApiTags('Audit Logs')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @Roles(...AUDIT_READERS)
  @ApiOperation({
    summary:
      'Audit logs of the acting tenant (X-Tenant-Id or the token tenant); admins and approvers only',
  })
  @ApiResponse({
    status: 200,
    description: 'List audit logs with optional filters',
    type: [AuditLog],
  })
  @ApiResponse({
    status: 403,
    description:
      'FORBIDDEN_ROLE, or TENANT_MISMATCH when tenantId names another tenant',
  })
  findAll(
    @Ctx() ctx: RequestContext,
    @Query() query: AuditLogQueryDto,
  ): Promise<AuditLog[]> {
    const { tenantId, limit, offset, ...filters } = query;
    return this.auditLogService.findWithFilters({
      ...filters,
      tenantId: this.auditLogService.readableTenant(ctx, tenantId),
      limit: auditListLimit(limit),
      offset: offset ? parseInt(offset, 10) : undefined,
    });
  }

  @Get(':id')
  @Roles(...AUDIT_READERS)
  @ApiResponse({
    status: 200,
    description: 'Get audit log by ID (404 outside the acting tenant)',
    type: AuditLog,
  })
  findOne(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
  ): Promise<AuditLog> {
    return findOrThrow(
      this.auditLogService.findOneInTenant(
        id,
        this.auditLogService.readableTenant(ctx),
      ),
      'AuditLog',
      id,
    );
  }

  @ReadOnlyAllowed()
  @Post()
  @SkipAudit()
  @ApiBody({ type: CreateAuditLogDto })
  @ApiResponse({ status: 201, description: 'Create audit log', type: AuditLog })
  create(
    @Ctx() ctx: RequestContext,
    @Body() data: CreateAuditLogDto,
  ): Promise<AuditLog> {
    if (!ctx.userId) {
      throw new ForbiddenException(
        'Audit entries require an authenticated caller',
      );
    }
    // Identity fields come from the token, never from the body (WF05)
    return this.auditLogService.create({
      ...data,
      userId: ctx.userId,
      tenantId: ctx.tenantId ?? undefined,
      organizationId: ctx.organizationId ?? undefined,
      timestamp: data.timestamp ? new Date(data.timestamp) : undefined,
    });
  }
}
