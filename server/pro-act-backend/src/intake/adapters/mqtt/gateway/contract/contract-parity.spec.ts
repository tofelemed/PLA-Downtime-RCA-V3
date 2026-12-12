import { readdirSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { contractSample } from '../../../../../../test/fixtures/mqtt/gateway';
import { GatewayMessageTypeName } from '../message-types/message-type';
import { GATEWAY_COMMON_SCHEMA, GATEWAY_SCHEMAS } from './gateway-schemas';
import { validateGatewayPayload } from './gateway-validator';

const BACKEND = resolve(__dirname, '..', '..', '..', '..', '..', '..');
const REPO = resolve(BACKEND, '..', '..');
const DOC_06 = resolve(
  REPO,
  'docs',
  'foundation',
  '06_MQTT_PAYLOAD_CONTRACT.md',
);
const CONTRACTS = resolve(REPO, 'contracts', 'mqtt', '1.0');
const SAMPLES = resolve(BACKEND, 'test', 'fixtures', 'mqtt', '1.0');

interface JsonSchemaDoc {
  $schema: string;
  $id: string;
}

/** The fenced ```json blocks of a markdown text in order: schemas (they carry `$schema`) and samples. */
function jsonBlocks(markdown: string): {
  schemas: JsonSchemaDoc[];
  samples: Record<string, unknown>[];
} {
  const blocks = [...markdown.matchAll(/```json\r?\n([\s\S]*?)```/g)].map(
    (match) => JSON.parse(match[1]) as Record<string, unknown>,
  );
  return {
    schemas: blocks.filter((b) => '$schema' in b) as unknown as JsonSchemaDoc[],
    samples: blocks.filter((b) => !('$schema' in b)),
  };
}

/** A published contract file by its `$id` or file name. */
function readContract(idOrFile: string): unknown {
  const file = idOrFile.split('/').pop() ?? idOrFile;
  return JSON.parse(readFileSync(resolve(CONTRACTS, file), 'utf8'));
}

const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('MQTT contract 1.0 parity (06 §2.4, §3)', () => {
  it('schemas and samples equal the 06 contract document', () => {
    const doc = jsonBlocks(readFileSync(DOC_06, 'utf8'));
    expect(doc.schemas.map((s) => s.$id.split('/').pop())).toEqual([
      'common.schema.json',
      'pla_declared.schema.json',
      'downtime_stop.schema.json',
      'measurement.schema.json',
      'gateway_status.schema.json',
    ]);
    doc.schemas.forEach((schema) =>
      expect(readContract(schema.$id)).toEqual(schema),
    );
    doc.samples.forEach((sample, i) =>
      expect(contractSample(i + 1)).toEqual(sample),
    );
    expect(doc.samples).toHaveLength(11);
    expect(GATEWAY_SCHEMAS.pla_declared).toEqual(
      readContract('pla_declared.schema.json'),
    );
  });

  it('every checked TS copy equals its published file, and there is no other file', () => {
    expect(readdirSync(CONTRACTS).sort()).toEqual([
      'common.schema.json',
      'downtime_stop.schema.json',
      'gateway_status.schema.json',
      'measurement.schema.json',
      'pla_declared.schema.json',
    ]);
    expect(plain(GATEWAY_COMMON_SCHEMA)).toEqual(
      readContract('common.schema.json'),
    );
    // gateway_status.schema.json stays published with contract 1.0; the intake no longer reads it (12 Dec 2026)
    for (const [type, schema] of Object.entries(GATEWAY_SCHEMAS)) {
      expect(plain(schema)).toEqual(readContract(`${type}.schema.json`));
    }
    expect(readdirSync(SAMPLES)).toHaveLength(11);
  });

  // samples 10 and 11 are gateway_status, a topic the intake no longer reads (owner decision 12 Dec 2026)
  it.each(Array.from({ length: 9 }, (_, i) => i + 1))(
    'sample %d validates against the schema of its message_type',
    (n) => {
      const sample = contractSample(n);
      const type = sample.message_type as GatewayMessageTypeName;
      expect(validateGatewayPayload(type, sample)).toEqual([]);
    },
  );

  it('names the failing field: an unknown property, a missing one, a bad pattern', () => {
    const sample: Record<string, unknown> = {
      ...contractSample(1),
      plant: 'MARUN',
    };
    delete sample.status;
    sample.period_end = '2026-11-03T14:29:59Z';
    expect(
      validateGatewayPayload('pla_declared', sample).map((v) => v.path),
    ).toEqual(expect.arrayContaining(['/plant', '/status', '/period_end']));
  });
});
