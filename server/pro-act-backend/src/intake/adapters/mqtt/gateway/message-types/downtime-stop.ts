import { payloadHash } from '../../../../envelope/envelope-validator';
import { gatewayMessageId } from '../gateway-ids';
import { FieldReader } from './field-reader';
import {
  eventControls,
  GatewayEventFields,
  GatewayMessageType,
  MessageInstant,
} from './message-type';

/**
 * `<prefix>/downtime` (`docs/MQTT_PAYLOADS_FOR_OT.md` §1): one stop of a unit, opened, closed and corrected through
 * revisions, flat. A `capacity_loss_fraction` makes it a slowdown (partial impact).
 */
export const STOP_STATUSES = ['OPEN', 'CLOSED', 'CANCELLED'] as const;

export interface DowntimeStopMessage extends GatewayEventFields {
  messageType: 'downtime_stop';
  status: (typeof STOP_STATUSES)[number];
  /** canonical UTC instants; the end null while the stop is ongoing */
  startTime: string;
  endTime: string | null;
  equipmentCode: string | null;
  reasonCode: string | null;
  /** above 0, at most 1: a slowdown; null = a full stop */
  capacityLossFraction: number | null;
  description: string | null;
}

/** `CLOSED` needs an end, `OPEN` has none, and an end lies after the start (half-open interval). */
function checkEnd(reader: FieldReader, message: DowntimeStopMessage): void {
  const { status, startTime, endTime } = message;
  if (status === 'CLOSED' && endTime === null) {
    throw reader.problem('end_time', 'is missing (status CLOSED)');
  }
  if (status === 'OPEN' && endTime !== null) {
    throw reader.problem('end_time', 'must be left out while status is OPEN');
  }
  if (endTime !== null && Date.parse(endTime) <= Date.parse(startTime)) {
    throw reader.problem('end_time', 'is not after /start_time');
  }
}

function parse(json: Record<string, unknown>): DowntimeStopMessage {
  const reader = new FieldReader(json);
  const message: DowntimeStopMessage = {
    messageType: 'downtime_stop',
    eventId: reader.text('event_id', 96),
    eventRevision: reader.revision('event_revision'),
    status: reader.oneOf('status', STOP_STATUSES),
    unitCode: reader.text('unit_code'),
    startTime: reader.instant('start_time'),
    endTime: reader.optionalInstant('end_time'),
    equipmentCode: reader.optionalText('equipment_code'),
    reasonCode: reader.optionalText('reason_code'),
    capacityLossFraction: reader.optionalNumber('capacity_loss_fraction', {
      above: 0,
      max: 1,
    }),
    description: reader.optionalText('description', 500),
  };
  checkEnd(reader, message);
  return message;
}

function instantsOf(message: DowntimeStopMessage): MessageInstant[] {
  const instants = [{ path: '/start_time', value: message.startTime }];
  if (message.endTime !== null) {
    instants.push({ path: '/end_time', value: message.endTime });
  }
  return instants;
}

/** One interval event from the stop start (end null = ongoing); CANCELLED is the handler's (it retracts). */
export const DOWNTIME_STOP: GatewayMessageType<DowntimeStopMessage> = {
  name: 'downtime_stop',
  topicSuffix: 'downtime',
  unitLevel: false,
  retained: false,
  schemaId: 'docs/MQTT_PAYLOADS_FOR_OT.md#1-downtime',
  parse,
  contentHash: (message) => payloadHash(message),
  instantsOf,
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
    observedAt: context.receivedAt.toISOString(),
    startTime: message.startTime,
    endTime: message.endTime,
    sourcePath: context.topic,
    values: { templateName: 'downtime_stop' },
    quality: { status: 'good' },
    controls: eventControls('downtime_stop', message, context.contentHash),
  }),
};
