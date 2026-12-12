import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ReasonCodeUnusable } from '../../../../../domain/codes/reason-code-usable';
import { MasterDataCodeResolverService } from '../../../../events/master-data-code-resolver.service';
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

/** The tenant and connection of one message. */
export interface GatewayCodeScope {
  tenantId: string;
  connectionId: string;
}

/** The code scope of a message (its envelope's tenant and connection). */
export function codeScopeOf(message: {
  tenantId: string;
  connectionId: string;
}): GatewayCodeScope {
  return { tenantId: message.tenantId, connectionId: message.connectionId };
}

const unknown = (delivered: string): CodeLookup => ({
  status: 'unknown',
  delivered,
});

const lookupOf = (row: CodeRow | null, delivered: string): CodeLookup =>
  row ? { status: 'resolved', id: row.id, code: row.code } : unknown(delivered);

/**
 * The codes of a gateway message (`docs/MQTT_PAYLOADS_FOR_OT.md` §3, OT sends the plant's own codes; aliases were
 * removed on 12 Dec 2026): units, the unit's assets and products by code (case-insensitive, the exact spelling
 * first), reasons through the code library in force at the event start (`MasterDataCodeResolverService`; an
 * ambiguous reason is unknown, never guessed; a retired, not-yet-effective or parent reason is unknown with
 * `notUsable`, D-P7-5). An unknown code keeps the delivered spelling, so the event's source facts name what OT sent.
 */
@Injectable()
export class GatewayCodeResolver {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly library: MasterDataCodeResolverService,
  ) {}

  async unit(scope: GatewayCodeScope, code: string): Promise<CodeLookup> {
    return lookupOf(
      await unitByCode(this.dataSource, scope.tenantId, code),
      code,
    );
  }

  async equipment(
    scope: GatewayCodeScope,
    unitId: string,
    code: string,
  ): Promise<CodeLookup> {
    const row = await assetByCode(
      this.dataSource,
      { tenantId: scope.tenantId, unitId },
      code,
    );
    return lookupOf(row, code);
  }

  async reason(
    scope: GatewayCodeScope,
    code: string,
    at: Date,
  ): Promise<CodeLookup> {
    const resolution = await this.library.resolveFacts(
      scope.tenantId,
      { reason: code },
      at,
    );
    const id = resolution.ids.reasonCodeId;
    if (id) return { status: 'resolved', id, code };
    const notUsable = resolution.reasonNotUsable;
    return notUsable
      ? { status: 'unknown', delivered: code, notUsable }
      : unknown(code);
  }

  async product(scope: GatewayCodeScope, code: string): Promise<CodeLookup> {
    return lookupOf(
      await productByCode(this.dataSource, scope.tenantId, code),
      code,
    );
  }
}
