import { payloadHash } from '../../../../envelope/envelope-validator';
import { gatewayMessageId } from '../gateway-ids';
import { FieldReader } from './field-reader';
import {
  eventControls,
  GatewayEventFields,
  GatewayMessageType,
  GatewayQuantity,
} from './message-type';

/**
 * `<prefix>/pla` (`docs/MQTT_PAYLOADS_FOR_OT.md` §2): the plant's declared production loss of one unit over one
 * shift or day, flat, in tonnes. A message with `shift_name` covers a shift, one without covers the whole day.
 */
export const PLA_STATUSES = ['DETECTED', 'CONFIRMED', 'CANCELLED'] as const;
export const PLA_CADENCES = ['shift', 'day'] as const;
export const MAX_PLA_REASONS = 10;
/** Every PLA figure is in tonnes. */
export const PLA_UOM = 't';

/** One item of the reason split: tonnes lost to the reason. */
export interface PlaReason {
  reasonCode: string;
  quantity: GatewayQuantity;
}

export interface PlaDeclaredMessage extends GatewayEventFields {
  messageType: 'pla_declared';
  productionDate: string;
  /** `shift` when `shift_name` is given, else `day` */
  cadence: (typeof PLA_CADENCES)[number];
  shiftName: string | null;
  /** canonical UTC instants */
  periodStart: string;
  periodEnd: string;
  productCode: string | null;
  planned: GatewayQuantity;
  actualGood: GatewayQuantity;
  /** signed: negative = overproduction (stored, never a loss) */
  shortfall: GatewayQuantity;
  status: (typeof PLA_STATUSES)[number];
  /** null when the message carries no split */
  reasons: PlaReason[] | null;
  /** `estimated`: true = the actual is an estimate (a weigher fault); null when not stated */
  estimated: boolean | null;
}

const tonnes = (value: number): GatewayQuantity => ({ value, uom: PLA_UOM });

function reasonsOf(reader: FieldReader): PlaReason[] | null {
  const items = reader.optionalList('reasons', MAX_PLA_REASONS);
  return (
    items?.map((item) => ({
      reasonCode: item.text('reason_code'),
      quantity: tonnes(item.number('quantity_t', { above: 0 })),
    })) ?? null
  );
}

function parse(json: Record<string, unknown>): PlaDeclaredMessage {
  const reader = new FieldReader(json);
  const shiftName = reader.optionalText('shift_name');
  const message: PlaDeclaredMessage = {
    messageType: 'pla_declared',
    eventId: reader.text('event_id', 96),
    eventRevision: reader.revision('event_revision'),
    status: reader.oneOf('status', PLA_STATUSES),
    unitCode: reader.text('unit_code'),
    productionDate: reader.date('production_date'),
    cadence: shiftName === null ? 'day' : 'shift',
    shiftName,
    periodStart: reader.instant('period_start', true),
    periodEnd: reader.instant('period_end', true),
    productCode: reader.optionalText('product_code'),
    planned: tonnes(reader.number('planned_t', { min: 0 })),
    actualGood: tonnes(reader.number('actual_good_t', { min: 0 })),
    shortfall: tonnes(reader.number('shortfall_t')),
    reasons: reasonsOf(reader),
    estimated: reader.optionalBoolean('estimated'),
  };
  if (Date.parse(message.periodEnd) <= Date.parse(message.periodStart)) {
    throw reader.problem('period_end', 'is not after /period_start');
  }
  return message;
}

/** One interval event over the declared window; CANCELLED is the handler's (it retracts). */
export const PLA_DECLARED: GatewayMessageType<PlaDeclaredMessage> = {
  name: 'pla_declared',
  topicSuffix: 'pla',
  unitLevel: false,
  retained: false,
  schemaId: 'docs/MQTT_PAYLOADS_FOR_OT.md#2-production-loss-pla',
  parse,
  contentHash: (message) => payloadHash(message),
  instantsOf: (message) => [
    { path: '/period_start', value: message.periodStart },
    { path: '/period_end', value: message.periodEnd },
  ],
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
    observedAt: context.receivedAt.toISOString(),
    startTime: message.periodStart,
    endTime: message.periodEnd,
    sourcePath: context.topic,
    values: { templateName: 'pla_declared' },
    quality: { status: 'good' },
    controls: eventControls('pla_declared', message, context.contentHash),
  }),
};
