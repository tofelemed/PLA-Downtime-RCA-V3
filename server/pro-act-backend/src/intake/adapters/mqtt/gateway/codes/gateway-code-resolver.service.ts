import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ReasonCodeUnusable } from '../../../../../domain/codes/reason-code-usable';
import { MasterDataCodeResolverService } from '../../../../events/master-data-code-resolver.service';
import { AliasMap, applyAlias } from './alias-map';
import { CodeAliasesService } from './code-aliases.service';
import {
  assetByCode,
  CodeRow,
  productByCode,
  unitByCode,
} from './code-lookups';

/** A code of a gateway message looked up in the plant: its id and canonical code, or the code as delivered. */
export type CodeLookup =
  | { status: 'resolved'; id: string; code: string }
  | {
      status: 'unknown';
      delivered: string;
      /** a reason that names a code of the plant which cannot be used at the event start (D-P7-5) */
      notUsable?: ReasonCodeUnusable;
    };

/** The tenant and connection of one message, with the connection's aliases (read once per message). */
export interface GatewayCodeScope {
  tenantId: string;
  connectionId: string;
  aliases: AliasMap;
}

const unknown = (delivered: string): CodeLookup => ({
  status: 'unknown',
  delivered,
});

const lookupOf = (row: CodeRow | null, delivered: string): CodeLookup =>
  row ? { status: 'resolved', id: row.id, code: row.code } : unknown(delivered);

/**
 * The codes of a gateway message (06 §4.2): the connection's alias first, then the plant's own codes — units, the
 * unit's assets and products by code (case-insensitive, the exact spelling first), reasons through the code library
 * in force at the event start (`MasterDataCodeResolverService`; an ambiguous reason is unknown, never guessed; a
 * retired, not-yet-effective or parent reason is unknown with `notUsable`, D-P7-5). An
 * unknown code keeps the delivered spelling, so the quarantine names what the gateway sent.
 */
@Injectable()
export class GatewayCodeResolver {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly aliases: CodeAliasesService,
    private readonly library: MasterDataCodeResolverService,
  ) {}

  async scopeOf(message: {
    tenantId: string;
    connectionId: string;
  }): Promise<GatewayCodeScope> {
    const { tenantId, connectionId } = message;
    const aliases = await this.aliases.aliasesOf({ tenantId, connectionId });
    return { tenantId, connectionId, aliases };
  }

  async unit(scope: GatewayCodeScope, code: string): Promise<CodeLookup> {
    const target = applyAlias(scope.aliases, 'unit', code);
    return lookupOf(
      await unitByCode(this.dataSource, scope.tenantId, target),
      code,
    );
  }

  async equipment(
    scope: GatewayCodeScope,
    unitId: string,
    code: string,
  ): Promise<CodeLookup> {
    const target = applyAlias(scope.aliases, 'equipment', code);
    const row = await assetByCode(
      this.dataSource,
      { tenantId: scope.tenantId, unitId },
      target,
    );
    return lookupOf(row, code);
  }

  async reason(
    scope: GatewayCodeScope,
    code: string,
    at: Date,
  ): Promise<CodeLookup> {
    const target = applyAlias(scope.aliases, 'reason', code);
    const resolution = await this.library.resolveFacts(
      scope.tenantId,
      { reason: target },
      at,
    );
    const id = resolution.ids.reasonCodeId;
    if (id) return { status: 'resolved', id, code: target };
    const notUsable = resolution.reasonNotUsable;
    return notUsable
      ? { status: 'unknown', delivered: code, notUsable }
      : unknown(code);
  }

  async product(scope: GatewayCodeScope, code: string): Promise<CodeLookup> {
    const target = applyAlias(scope.aliases, 'product', code);
    return lookupOf(
      await productByCode(this.dataSource, scope.tenantId, target),
      code,
    );
  }

  /** The canonical shift name after the alias (checked against the calendar by Phase 4, task 4.7). */
  shift(scope: GatewayCodeScope, name: string): Promise<string> {
    return Promise.resolve(applyAlias(scope.aliases, 'shift', name));
  }
}
