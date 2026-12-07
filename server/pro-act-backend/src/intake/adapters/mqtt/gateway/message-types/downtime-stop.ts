import { GATEWAY_SCHEMAS } from '../contract/gateway-schemas';
import { gatewayMessageId } from '../gateway-ids';
import { eventEnvelopeOf, MessageReader, piSourceOf } from './message-reader';
import {
  eventControls,
  GatewayEventEnvelope,
  GatewayMessageType,
  GatewayPiSource,
  utcInstant,
} from './message-type';

/** `downtime_stop` (06 §3.2): one stop of a unit, opened, closed and corrected through revisions. */
/** The schema's own enums, so a reader never refuses a value the schema let through. */
const STOP = GATEWAY_SCHEMAS.downtime_stop.properties;
export const STOP_STATUSES = STOP.status.enum;
export const SCHEDULE_CLASSES = STOP.schedule_class.enum;
export const STOP_IMPACTS = STOP.impact.enum;

export interface DowntimeStopMessage extends GatewayEventEnvelope {
  messageType: 'downtime_stop';
  productionDate: string;
  status: (typeof STOP_STATUSES)[number];
  startTime: string;
  /** null while the stop is ongoing */
  endTime: string | null;
  equipmentCode: string | null;
  reasonCode: string | null;
  scheduleClass: (typeof SCHEDULE_CLASSES)[number] | null;
  impact: (typeof STOP_IMPACTS)[number] | null;
  capacityLossFraction: number | null;
  description: string | null;
  piSource: GatewayPiSource | null;
}

function parse(json: Record<string, unknown>): DowntimeStopMessage {
  const reader = new MessageReader(json);
  return {
    ...eventEnvelopeOf(reader),
    messageType: 'downtime_stop',
    productionDate: reader.string('production_date'),
    status: reader.oneOf('status', STOP_STATUSES),
    startTime: reader.string('start_time'),
    endTime: reader.optionalString('end_time'),
    equipmentCode: reader.optionalString('equipment_code'),
    reasonCode: reader.optionalString('reason_code'),
    scheduleClass: reader.optionalOneOf('schedule_class', SCHEDULE_CLASSES),
    impact: reader.optionalOneOf('impact', STOP_IMPACTS),
    capacityLossFraction: reader.optionalNumber('capacity_loss_fraction'),
    description: reader.optionalString('description'),
    piSource: piSourceOf(reader),
  };
}

/** One interval event from the stop start (end null = ongoing); CANCELLED is the handler's (it retracts). */
export const DOWNTIME_STOP: GatewayMessageType<DowntimeStopMessage> = {
  name: 'downtime_stop',
  topicSuffix: 'downtime',
  unitLevel: false,
  retained: false,
  schemaId: GATEWAY_SCHEMAS.downtime_stop.$id,
  parse,
  envelopeParts: (message, context) => ({
    messageId: gatewayMessageId(
      'downtime_stop',
      message.eventId,
      message.eventRevision,
      context.contentHash,
    ),
    sourceObjectId: `downtime:${message.eventId}`,
    sourceRevision: String(message.eventRevision),
    operation: 'observe',
    kind: 'interval_event',
    observedAt: utcInstant(message.publishedAt),
    startTime: utcInstant(message.startTime),
    endTime: message.endTime === null ? null : utcInstant(message.endTime),
    sourcePath: context.topic,
    values: { templateName: 'downtime_stop' },
    quality: { status: 'good' },
    controls: eventControls('downtime_stop', message, context.contentHash),
  }),
};
