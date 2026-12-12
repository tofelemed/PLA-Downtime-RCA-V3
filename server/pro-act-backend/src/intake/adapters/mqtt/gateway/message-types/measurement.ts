import {
  EnvelopeQuality,
  EnvelopeSample,
} from '../../../../envelope/canonical-envelope';
import { instantValuesOf } from '../contract/gateway-instants';
import { GATEWAY_SCHEMAS } from '../contract/gateway-schemas';
import { gatewayContentHash, gatewayMessageId, hashPart } from '../gateway-ids';
import {
  eventEnvelopeOf,
  GatewayEventEnvelope,
  MessageReader,
} from './message-reader';
import {
  eventControls,
  GatewayMessageType,
  MessageInstant,
  utcInstant,
} from './message-type';

/** `measurement` (06 §3.3): one unit's PI samples, at most 500, each with its own time and PI value flags. */
export interface MeasurementSampleQuality {
  good: boolean;
  questionable: boolean;
  substituted: boolean;
  annotated: boolean;
}

export interface MeasurementSample {
  point: string;
  /** a number, a digital state name, or null with `systemState` */
  value: number | string | null;
  uom: string | null;
  timestamp: string;
  quality: MeasurementSampleQuality;
  systemState: string | null;
}

export interface MeasurementMessage extends GatewayEventEnvelope {
  messageType: 'measurement';
  samples: MeasurementSample[];
}

function sampleOf(reader: MessageReader): MeasurementSample {
  const quality = reader.child('quality');
  const value = reader.raw('value');
  return {
    point: reader.string('point'),
    value:
      typeof value === 'number' || typeof value === 'string' ? value : null,
    uom: reader.optionalString('uom'),
    timestamp: reader.string('timestamp'),
    quality: {
      good: quality.optionalBoolean('good') === true,
      questionable: quality.optionalBoolean('questionable') === true,
      substituted: quality.optionalBoolean('substituted') === true,
      annotated: quality.optionalBoolean('annotated') === true,
    },
    systemState: reader.optionalString('system_state'),
  };
}

function parse(json: Record<string, unknown>): MeasurementMessage {
  const reader = new MessageReader(json);
  return {
    ...eventEnvelopeOf(reader),
    messageType: 'measurement',
    samples: reader.children('samples').map(sampleOf),
  };
}

/** PI flags as the PI connector maps them: not good → bad, questionable → uncertain, else good; flags kept. */
export function sampleQualityOf(
  quality: MeasurementSampleQuality,
): EnvelopeQuality {
  const status = !quality.good
    ? 'bad'
    : quality.questionable
      ? 'uncertain'
      : 'good';
  const flags = (['substituted', 'annotated'] as const).filter(
    (flag) => quality[flag],
  );
  return flags.length > 0 ? { status, sourceFlags: [...flags] } : { status };
}

function envelopeSampleOf(sample: MeasurementSample): EnvelopeSample {
  return {
    signalRef: sample.point,
    observedAt: utcInstant(sample.timestamp),
    value: sample.value,
    unit: sample.uom,
    quality: sampleQualityOf(sample.quality),
    ...(sample.systemState !== null ? { systemState: sample.systemState } : {}),
  };
}

const RANK: Readonly<Record<EnvelopeQuality['status'], number>> = {
  good: 0,
  uncertain: 1,
  missing: 2,
  bad: 3,
};

/** The batch quality: its worst sample's status (each sample keeps its own). */
function worstOf(samples: readonly EnvelopeSample[]): EnvelopeQuality {
  const worst = samples.reduce<EnvelopeQuality['status']>(
    (status, sample) =>
      RANK[sample.quality.status] > RANK[status]
        ? sample.quality.status
        : status,
    'good',
  );
  return { status: worst };
}

/**
 * One envelope per batch with `values.samples`. The source object is the batch content (`measurement:<event_id>:
 * <16 hex>`), so ordering never compares two contents of one batch id: a PI archive edit re-sent under the same
 * `event_id` and revision 1 is a new object whose samples replace per point and time (06 §4.3).
 */
export const MEASUREMENT: GatewayMessageType<MeasurementMessage> = {
  name: 'measurement',
  topicSuffix: 'measurement',
  unitLevel: true,
  retained: false,
  schemaId: GATEWAY_SCHEMAS.measurement.$id,
  parse,
  contentHash: (_message, json) => gatewayContentHash(json),
  instantsOf: (_message, json) =>
    instantValuesOf(json).filter(
      (instant): instant is MessageInstant => typeof instant.value === 'string',
    ),
  envelopeParts: (message, context) => {
    const samples = message.samples.map(envelopeSampleOf);
    return {
      messageId: gatewayMessageId(
        'measurement',
        message.eventId,
        message.eventRevision,
        context.contentHash,
      ),
      sourceObjectId: `measurement:${message.eventId}:${hashPart(context.contentHash, 16)}`,
      sourceRevision: '1',
      operation: 'observe',
      kind: 'measurement',
      observedAt: utcInstant(message.publishedAt),
      sourcePath: context.topic,
      values: { samples },
      quality: worstOf(samples),
      controls: {
        ...eventControls('measurement', message, context.contentHash),
        publishedAt: utcInstant(message.publishedAt),
      },
    };
  },
};
