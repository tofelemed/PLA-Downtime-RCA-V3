import { readdirSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { contractSample } from '../../../../../../test/fixtures/mqtt/gateway';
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

/**
 * Contract 1.0 is still the format of `measurement` (until it is removed); `pla` and `downtime` are the flat OT
 * messages of `docs/MQTT_PAYLOADS_FOR_OT.md` since 12 Dec 2026, so only the common and measurement schemas are
 * checked copies, and only the measurement samples (8, 9) still equal the 06 document.
 */
describe('MQTT contract 1.0 parity for measurement (06 §2.4, §3.3)', () => {
  it('the measurement samples and schemas equal the 06 contract document', () => {
    const doc = jsonBlocks(readFileSync(DOC_06, 'utf8'));
    const ids = doc.schemas.map((s) => s.$id.split('/').pop());
    for (const file of ['common.schema.json', 'measurement.schema.json']) {
      const schema = doc.schemas[ids.indexOf(file)];
      expect(readContract(schema.$id)).toEqual(schema);
    }
    expect(doc.samples).toHaveLength(11);
    expect(contractSample(8)).toEqual(doc.samples[7]);
    expect(contractSample(9)).toEqual(doc.samples[8]);
  });

  it('every checked TS copy equals its published file', () => {
    expect(plain(GATEWAY_COMMON_SCHEMA)).toEqual(
      readContract('common.schema.json'),
    );
    expect(plain(GATEWAY_SCHEMAS.measurement)).toEqual(
      readContract('measurement.schema.json'),
    );
    expect(readdirSync(SAMPLES)).toHaveLength(11);
  });

  it.each([8, 9])('sample %d validates against the measurement schema', (n) => {
    expect(validateGatewayPayload('measurement', contractSample(n))).toEqual(
      [],
    );
  });

  it('names the failing field: an unknown property, a missing one', () => {
    const sample: Record<string, unknown> = {
      ...contractSample(8),
      plant: 'MARUN',
    };
    delete sample.samples;
    expect(
      validateGatewayPayload('measurement', sample).map((v) => v.path),
    ).toEqual(expect.arrayContaining(['/plant', '/samples']));
  });
});
