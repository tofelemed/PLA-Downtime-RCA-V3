import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { declaredQuantity } from '../../../../../production-event/production-loss';
import { CanonicalEnvelope } from '../../../../envelope/canonical-envelope';
import { EventIngestService } from '../../../../events/event-ingest.service';
import {
  LinkedQuarantine,
  NormalizationHandler,
  NormalizationHandlerRegistry,
  NormalizationInput,
  NormalizationResult,
} from '../../../../normalization/normalization-handler';
import { GatewayCodeResolver } from '../codes/gateway-code-resolver.service';
import { PlaDeclaredMessage } from '../message-types/pla-declared';
import {
  gatewayEventColumns,
  GatewayEventTarget,
  GatewayEventWrite,
  gatewayMessageOf,
  isGatewayEnvelope,
  writeGatewayEvent,
} from './gateway-message';
import { unknownProduct } from './linked-quarantines';
import { plaCodingOf, profileUomsOf, uomCheckOf } from './pla-coding';
import { plaDeclaredFigures, plaSourceFacts } from './pla-figures';

const DESCRIPTION = 'Production loss declared by the plant (gateway)';

/**
 * Normaliser of `pla_declared` (06 §3.1): one declared production loss event per unit and window (`pla:<event_id>`
 * of its connection) whose quantity is the shortfall (0 for overproduction, P3-7) and whose `declaredFigures` keep
 * the plant's figures, status and PI provenance. Codes go through the connection's aliases (06 §4.2): a complete
 * reason split codes the loss (an incomplete one leaves it uncoded, P3-6; an invalid one is `reason_split_invalid`),
 * an unknown product is `unknown_product`, figures in another unit than the unit's production profile are
 * `uom_mismatch` (stored unconverted). A higher revision replaces the figures as a source revision and re-codes only
 * coding the source itself set (owner decision N1); `CANCELLED` retracts the event. Date, canonical shift name,
 * cadence, product and the split are kept as source facts (Phase 4 reads them).
 */
@Injectable()
export class PlaDeclaredHandler implements NormalizationHandler, OnModuleInit {
  readonly name = 'gateway-pla-declared';

  constructor(
    private readonly registry: NormalizationHandlerRegistry,
    private readonly events: EventIngestService,
    private readonly codes: GatewayCodeResolver,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  supports(envelope: CanonicalEnvelope): boolean {
    return isGatewayEnvelope(envelope, 'pla_declared');
  }

  handle(input: NormalizationInput): Promise<NormalizationResult> {
    const { envelope } = input;
    const message = gatewayMessageOf<PlaDeclaredMessage>(
      envelope,
      'pla_declared',
    );
    return writeGatewayEvent(
      { events: this.events, codes: this.codes },
      {
        envelope,
        unitCode: message.unitCode,
        revision: message.eventRevision,
        cancelled: message.status === 'CANCELLED',
        build: (target) => this.plaEventOf(envelope, message, target),
      },
    );
  }

  /** The declared production loss of the message on its unit, with its coding, source facts and open rows. */
  private async plaEventOf(
    envelope: CanonicalEnvelope,
    message: PlaDeclaredMessage,
    target: GatewayEventTarget,
  ): Promise<GatewayEventWrite> {
    const { scope } = target;
    const figures = plaDeclaredFigures(message);
    const end = new Date(message.periodEnd);
    const product = await this.codes.product(scope, message.productCode);
    const coding = await plaCodingOf(this.codes, scope, message);
    const productId = product.status === 'resolved' ? product.id : null;
    const quarantines: LinkedQuarantine[] = [
      ...(productId ? [] : [unknownProduct(message.productCode)]),
      ...coding.quarantines,
      ...(await this.uomQuarantines(message, target, productId)),
    ];
    const shiftName = message.shiftName
      ? await this.codes.shift(scope, message.shiftName)
      : null;
    return {
      dto: {
        ...gatewayEventColumns(envelope, target.unitId),
        eventType: 'ProductionLoss',
        classification: { physicalType: 'production_loss' },
        startTime: new Date(message.periodStart).toISOString(),
        endTime: end.toISOString(),
        description: DESCRIPTION,
        quantity: declaredQuantity(figures),
        quantityUom: figures.uom,
        declaredFigures: figures,
        ...coding.columns,
      },
      facts: { ...plaSourceFacts(message), shiftName },
      end,
      quarantines,
    };
  }

  /** The figures' unit against the unit's production profiles in force at the period start. */
  private async uomQuarantines(
    message: PlaDeclaredMessage,
    target: GatewayEventTarget,
    productId: string | null,
  ): Promise<LinkedQuarantine[]> {
    const uoms = await profileUomsOf(
      this.dataSource,
      { tenantId: target.scope.tenantId, unitId: target.unitId, productId },
      new Date(message.periodStart),
    );
    const mismatch = uomCheckOf(uoms, message.shortfall.uom);
    return mismatch ? [mismatch] : [];
  }
}
