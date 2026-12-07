import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Raw, Repository } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../../../../../common/context/request-context';
import { IntegrationConnectionService } from '../../../../connections/integration-connection.service';
import { IntegrationConnection } from '../../../../entities/integration-connection.entity';
import { AliasEntry, AliasMap, aliasMapOf } from './alias-map';
import { CodeAlias } from './code-alias.entity';
import { targetCodeExists } from './code-lookups';

/** What a person binds: the plant's code for a code the connection's gateway sends. */
export type NewCodeAlias = AliasEntry;

const UNIQUE_VIOLATION = '23505';

/** Aliases translate contract 1.0 codes: only a gateway connection sends them (a PI connection maps by template). */
function assertGatewayConnection(connection: IntegrationConnection): void {
  const profile = connection.endpointConfig?.payloadProfile;
  const isGateway =
    typeof profile === 'object' &&
    profile !== null &&
    (profile as Record<string, unknown>).kind === 'gateway';
  if (isGateway) return;
  throw new UnprocessableEntityException({
    code: 'ALIAS_CONNECTION_NOT_GATEWAY',
    message: 'Code aliases apply only to an MQTT gateway connection',
  });
}

const aliasExists = () =>
  new ConflictException({
    code: 'ALIAS_EXISTS',
    message: 'This connection already has an alias for that code',
  });

/**
 * The alias table of each MQTT connection (06 §4.2). `aliasesOf` is read on every gateway message, with no cache:
 * one indexed query on a small table, so a binding works at once in the worker that runs the replay job. Writes are
 * tenant-scoped and checked: a target must be a unit, asset, reason or product code of the plant (a shift name is
 * checked against the calendar by Phase 4).
 */
@Injectable()
export class CodeAliasesService {
  constructor(
    @InjectRepository(CodeAlias)
    private readonly aliases: Repository<CodeAlias>,
    private readonly connections: IntegrationConnectionService,
  ) {}

  async aliasesOf(scope: {
    tenantId: string;
    connectionId: string;
  }): Promise<AliasMap> {
    const rows = await this.aliases.find({
      where: { tenantId: scope.tenantId, connectionId: scope.connectionId },
      select: { field: true, sourceCode: true, targetCode: true },
    });
    return aliasMapOf(rows);
  }

  /** The connection's aliases by field and source code; a foreign connection is 404. */
  async list(
    context: RequestContext,
    connectionId: string,
  ): Promise<CodeAlias[]> {
    await this.connections.get(context, connectionId);
    return this.aliases.find({
      where: { tenantId: requireTenantId(context), connectionId },
      order: { field: 'ASC', sourceCode: 'ASC', id: 'ASC' },
    });
  }

  /**
   * 422 ALIAS_CONNECTION_NOT_GATEWAY when the connection is not a gateway connection; 422 ALIAS_TARGET_UNKNOWN when
   * the plant has no such target code; 409 ALIAS_EXISTS for a second alias.
   */
  async create(
    context: RequestContext,
    connectionId: string,
    input: NewCodeAlias,
  ): Promise<CodeAlias> {
    assertGatewayConnection(await this.connections.get(context, connectionId));
    const tenantId = requireTenantId(context);
    const known = await targetCodeExists(this.aliases.manager, tenantId, {
      field: input.field,
      code: input.targetCode,
    });
    if (!known) {
      throw new UnprocessableEntityException({
        code: 'ALIAS_TARGET_UNKNOWN',
        message: `"${input.targetCode}" is not a ${input.field} code of this plant`,
      });
    }
    await this.assertNoAlias(tenantId, connectionId, input);
    return this.insert(context, connectionId, input);
  }

  /** Removes one alias of the connection; another id is 404. Messages after the removal are looked up as sent. */
  async remove(
    context: RequestContext,
    connectionId: string,
    aliasId: string,
  ): Promise<void> {
    await this.connections.get(context, connectionId);
    const result = await this.aliases.delete({
      id: aliasId,
      tenantId: requireTenantId(context),
      connectionId,
    });
    if (!result.affected) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Alias not found',
      });
    }
  }

  private async assertNoAlias(
    tenantId: string,
    connectionId: string,
    input: NewCodeAlias,
  ): Promise<void> {
    const existing = await this.aliases.findOne({
      where: {
        tenantId,
        connectionId,
        field: input.field,
        sourceCode: Raw((column) => `lower(${column}) = lower(:code)`, {
          code: input.sourceCode,
        }),
      },
      select: { id: true },
    });
    if (existing) throw aliasExists();
  }

  /** A concurrent duplicate is caught by the unique index and answered as the pre-check would. */
  private async insert(
    context: RequestContext,
    connectionId: string,
    input: NewCodeAlias,
  ): Promise<CodeAlias> {
    try {
      return await this.aliases.save(
        this.aliases.create({
          tenantId: requireTenantId(context),
          connectionId,
          field: input.field,
          sourceCode: input.sourceCode,
          targetCode: input.targetCode,
          createdBy: context.userId,
          updatedBy: context.userId,
        }),
      );
    } catch (error) {
      if ((error as { code?: unknown }).code === UNIQUE_VIOLATION) {
        throw aliasExists();
      }
      throw error;
    }
  }
}
