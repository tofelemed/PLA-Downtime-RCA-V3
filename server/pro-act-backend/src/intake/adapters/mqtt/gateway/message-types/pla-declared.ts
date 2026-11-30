import { GATEWAY_SCHEMAS } from '../contract/gateway-schemas';
import { gatewayMessageId } from '../gateway-ids';
import { eventEnvelopeOf, MessageReader, piSourceOf } from './message-reader';
import {
  eventControls,
  GatewayEventEnvelope,
  GatewayMessageType,
  GatewayPiSource,
  GatewayQuantity,
  utcInstant,
} from './message-type';

/**
 * `pla_declared` (06 §3.1): the plant's declared production loss of one unit over one shift or day. The vocabularies
 * are the schema's own enums, so a reader never refuses a value the schema let through.
 */
const PLA = GATEWAY_SCHEMAS.pla_declared.properties;
export const PLA_STATUSES = PLA.status.enum;
export const PLA_CADENCES = PLA.cadence.enum;
export const MEASUREMENT_QUALITY_FLAGS =
  PLA.measurement_quality.properties.flag.enum;

/** One item of the reason split: a quantity or a share of the shortfall (never both). */
export interface PlaReason {
  reasonCode: string;
  quantity: GatewayQuantity | null;
  share: number | null;
}

export interface PlaMeasurementQuality {
  flag: (typeof MEASUREMENT_QUALITY_FLAGS)[number];
  weigherFault: boolean;
  note: string | null;
}

export interface PlaDeclaredMessage extends GatewayEventEnvelope {
  messageType: 'pla_declared';
  productionDate: string;
  cadence: (typeof PLA_CADENCES)[number];
  /** present exactly when `cadence` is `shift` */
  shiftName: string | null;
  periodStart: string;
  periodEnd: string;
  productCode: string;
  planned: GatewayQuantity;
  actualGood: GatewayQuantity;
  /** signed: negative = overproduction (stored, never a loss) */
  shortfall: GatewayQuantity;
  status: (typeof PLA_STATUSES)[number];
  /** null when the message carries no split */
  reasons: PlaReason[] | null;
  measurementQuality: PlaMeasurementQuality | null;
  piSource: GatewayPiSource | null;
}

function reasonsOf(reader: MessageReader): PlaReason[] | null {
  if (reader.raw('reasons') === undefined) return null;
  return reader.children('reasons').map((item) => ({
    reasonCode: item.string('reason_code'),
    quantity: item.optionalChild('quantity') ? item.quantity('quantity') : null,
    share: item.optionalNumber('share'),
  }));
}

function measurementQualityOf(
  reader: MessageReader,
): PlaMeasurementQuality | null {
  const quality = reader.optionalChild('measurement_quality');
  if (!quality) return null;
  return {
    flag: quality.oneOf('flag', MEASUREMENT_QUALITY_FLAGS),
    weigherFault: quality.optionalBoolean('weigher_fault') === true,
    note: quality.optionalString('note'),
  };
}

function parse(json: Record<string, unknown>): PlaDeclaredMessage {
  const reader = new MessageReader(json);
  return {
    ...eventEnvelopeOf(reader),
    messageType: 'pla_declared',
    productionDate: reader.string('production_date'),
    cadence: reader.oneOf('cadence', PLA_CADENCES),
    shiftName: reader.optionalString('shift_name'),
    periodStart: reader.string('period_start'),
    periodEnd: reader.string('period_end'),
    productCode: reader.string('product_code'),
    planned: reader.quantity('planned'),
    actualGood: reader.quantity('actual_good'),
    shortfall: reader.quantity('shortfall'),
    status: reader.oneOf('status', PLA_STATUSES),
    reasons: reasonsOf(reader),
    measurementQuality: measurementQualityOf(reader),
    piSource: piSourceOf(reader),
  };
}

/** One interval event over the declared window; CANCELLED is the handler's (it retracts). */
export const PLA_DECLARED: GatewayMessageType<PlaDeclaredMessage> = {
  name: 'pla_declared',
  topicSuffix: 'pla',
  unitLevel: false,
  retained: false,
  schemaId: GATEWAY_SCHEMAS.pla_declared.$id,
  parse,
  envelopeParts: (message, context) => ({
    messageId: gatewayMessageId(
      'pla_declared',
      message.eventId,
      message.eventRevision,
      context.contentHash,
    ),
    sourceObjectId: `pla:${message.eventId}`,
    sourceRevision: String(message.eventRevision),
    operation: 'observe',
    kind: 'interval_event',
    observedAt: utcInstant(message.publishedAt),
    startTime: utcInstant(message.periodStart),
    endTime: utcInstant(message.periodEnd),
    sourcePath: context.topic,
    values: { templateName: 'pla_declared' },
    quality: { status: 'good' },
    controls: eventControls('pla_declared', message, context.contentHash),
  }),
};
