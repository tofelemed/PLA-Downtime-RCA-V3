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
import { plaCodingOf, profileUomsOf, uomCheckOf } from './pla-coding';
import { plaDeclaredFigures, plaSourceFacts } from './pla-figures';

const DESCRIPTION = 'Production loss declared by the plant (gateway)';

/** Outcomes after which the stored row is the message's event, so its production day is written (again). */
const DAY_OUTCOMES: ReadonlySet<string> = new Set([
  'created',
  'updated',
  'unchanged',
  'duplicate',
]);

/** The message's shift name; none for a whole-day message. */
const shiftOf = (message: PlaDeclaredMessage): string | null =>
  message.cadence === 'day' ? null : message.shiftName;

/**
 * Normaliser of `<prefix>/pla` (`docs/MQTT_PAYLOADS_FOR_OT.md` §2): one declared production loss event per unit and
 * window (`pla:<event_id>` of its connection) whose quantity is the shortfall (0 for overproduction, P3-7) and whose
 * `declaredFigures` keep the plant's figures and status. A complete reason split codes the loss (an incomplete one,
 * or one with reason codes the plant does not have, prefills its resolved weights with no reason code and leaves it
 * uncoded, decision 15; an invalid one is `reason_split_invalid`). An unknown product is left off the event, its code
 * kept as the `productCode` fact (no rejected row, 12 Dec 2026). Figures in another unit than the unit's production
 * profile are `uom_mismatch` (stored unconverted). A higher revision replaces the figures as a source revision and
 * re-codes only coding the source itself set (owner decision N1); `CANCELLED` retracts the event. Date, shift name,
 * cadence, product and the split are kept as source facts (Phase 4 reads them). The message's production date and
 * shift go on the row after every write that leaves it the message's event, a duplicate included (4.1).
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

  async handle(input: NormalizationInput): Promise<NormalizationResult> {
    const { envelope } = input;
    const message = gatewayMessageOf<PlaDeclaredMessage>(
      envelope,
      'pla_declared',
    );
    const result = await writeGatewayEvent(
      { events: this.events, codes: this.codes },
      {
        envelope,
        unitCode: message.unitCode,
        revision: message.eventRevision,
        cancelled: message.status === 'CANCELLED',
        build: (target) => this.plaEventOf(envelope, message, target),
      },
    );
    if (
      result.status !== 'applied' ||
      !result.canonicalEventId ||
      !DAY_OUTCOMES.has(result.outcome) ||
      message.status === 'CANCELLED'
    ) {
      return result;
    }
    await this.events.setDeclaredDay(result.canonicalEventId, {
      productionDate: message.productionDate,
      shiftName: shiftOf(message),
    });
    await this.events.reviewDeclaredDay(result.canonicalEventId);
    return result;
  }

  /** The declared production loss of the message on its unit, with its coding, source facts and open rows. */
  private async plaEventOf(
    envelope: CanonicalEnvelope,
    message: PlaDeclaredMessage,
    target: GatewayEventTarget,
  ): Promise<GatewayEventWrite> {
    const figures = plaDeclaredFigures(message);
    const end = new Date(message.periodEnd);
    const productId = await this.productIdOf(target, message.productCode);
    const coding = await plaCodingOf(this.codes, target.scope, message);
    const quarantines: LinkedQuarantine[] = [
      ...coding.quarantines,
      ...(await this.uomQuarantines(message, target, productId)),
    ];
    return {
      dto: {
        ...gatewayEventColumns(envelope, target.unitId),
        eventType: 'ProductionLoss',
        classification: { physicalType: 'production_loss' },
        startTime: message.periodStart,
        endTime: end.toISOString(),
        description: DESCRIPTION,
        quantity: declaredQuantity(figures),
        quantityUom: figures.uom,
        declaredFigures: figures,
        ...coding.columns,
      },
      facts: { ...plaSourceFacts(message), shiftName: shiftOf(message) },
      end,
      quarantines,
    };
  }

  /** The plant's product of the code, or null when none is sent or the plant has no such product. */
  private async productIdOf(
    target: GatewayEventTarget,
    code: string | null,
  ): Promise<string | null> {
    if (code === null) return null;
    const product = await this.codes.product(target.scope, code);
    return product.status === 'resolved' ? product.id : null;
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
