import { DECORATORS } from '@nestjs/swagger/dist/constants';
import { getMetadataStorage } from 'class-validator';
import { readFileSync } from 'fs';
import { join } from 'path';
import { rejectedFields } from '../../test/support/dto-validation';
import { grepSources, sourceFiles } from '../../test/support/source-scan';
import { ListQueryDto } from './common/list-query.dto';
import { LossStatementQueryDto } from './loss-statement/loss-statement.dto';
import { CreateProductionEventV2Dto } from './production-events/production-event-v2-write.dto';
import { ChangeRecordDto } from './rca/rca-analyses-v2.dto';

const BACKEND_ROOT = join(__dirname, '..', '..');
const UNIT = '2f1b4a6e-1111-4c3d-8e9f-000000000001';
const validEvent = { unitId: UNIT, startTime: '2026-11-03T02:30:00Z' };
const validChange = {
  id: 'c1',
  category: 'Equipment',
  description: 'Screen pack changed on Extruder1',
  changeDate: '2026-11-03',
  relatedToIncident: true,
  impactLevel: 'High',
};

type Constructor = abstract new (...args: never[]) => unknown;
type Wire = 'date-time' | 'date';
const WIRE_RULE: Record<Wire, string> = {
  'date-time': 'isInstant',
  date: 'isOperationalDate',
};

/** Every exported class of every source file that declares validated, documented request fields. */
async function dtoClasses(): Promise<Constructor[]> {
  const files = sourceFiles().filter((file) => {
    const text = readFileSync(join(BACKEND_ROOT, file), 'utf8');
    return /from 'class-validator'/.test(text) && /@ApiProperty/.test(text);
  });
  const classes = new Set<Constructor>();
  for (const file of files) {
    const exported = (await import(join(BACKEND_ROOT, file))) as Record<
      string,
      unknown
    >;
    Object.values(exported)
      .filter((value): value is Constructor => typeof value === 'function')
      .forEach((value) => classes.add(value));
  }
  return [...classes];
}

function swaggerFormat(target: Constructor, property: string): unknown {
  const options = Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES,
    target.prototype as object,
    property,
  ) as { format?: unknown } | undefined;
  return options?.format;
}

/** `Class.property` of each validated property, with the wire rule it carries and the format it documents. */
async function validatedFields(): Promise<
  Array<{ field: string; rules: string[]; format: unknown; type: unknown }>
> {
  const storage = getMetadataStorage();
  return (await dtoClasses()).flatMap((target) => {
    const metadata = storage.getTargetValidationMetadatas(
      target,
      '',
      false,
      false,
    );
    const byProperty = new Map<string, string[]>();
    metadata.forEach((m) =>
      byProperty.set(m.propertyName, [
        ...(byProperty.get(m.propertyName) ?? []),
        m.name ?? m.type,
      ]),
    );
    return [...byProperty].map(([property, rules]) => ({
      field: `${target.name}.${property}`,
      rules,
      format: swaggerFormat(target, property),
      type: Reflect.getMetadata(
        'design:type',
        target.prototype as object,
        property,
      ) as unknown,
    }));
  });
}

describe('instants and dates at the API boundary (R4, Task 1.2)', () => {
  it('refuses an offset-less start time on a production event with 400 naming the field', async () => {
    expect(
      await rejectedFields(CreateProductionEventV2Dto, validEvent),
    ).toEqual([]);
    expect(
      await rejectedFields(CreateProductionEventV2Dto, {
        ...validEvent,
        startTime: '2026-11-03T06:00:00',
      }),
    ).toContain('startTime');
  });

  it('refuses an offset-less window on the loss statement query', async () => {
    expect(
      await rejectedFields(LossStatementQueryDto, {
        from: '2026-11-01T00:00:00',
        to: '2026-11-15T00:00:00Z',
      }),
    ).toEqual(['from']);
    expect(
      await rejectedFields(LossStatementQueryDto, {
        from: '2026-11-01T00:00:00+03:30',
        to: '2026-11-15T00:00:00Z',
      }),
    ).toEqual([]);
  });

  it('refuses a seconds-less instant and a "+03:30" a query string decoded to a space', async () => {
    expect(
      await rejectedFields(ListQueryDto, { from: '2026-11-01T06:00+03:30' }),
    ).toEqual(['from']);
    expect(
      await rejectedFields(ListQueryDto, { to: '2026-11-01T06:00:00 03:30' }),
    ).toEqual(['to']);
    expect(await rejectedFields(ListQueryDto, { from: '2026-11-01' })).toEqual([
      'from',
    ]);
  });

  it('a date-only field takes a calendar date and refuses an instant (ChangeRecordDto.changeDate)', async () => {
    expect(
      await rejectedFields(ChangeRecordDto, {
        ...validChange,
        changeDate: '2026-11-03',
      }),
    ).toEqual([]);
    expect(
      await rejectedFields(ChangeRecordDto, {
        ...validChange,
        changeDate: '2026-11-03T00:00:00Z',
      }),
    ).toContain('changeDate');
    expect(
      await rejectedFields(ChangeRecordDto, {
        ...validChange,
        changeDate: '2026-02-30',
      }),
    ).toContain('changeDate');
  });

  it('no DTO under src/ still uses IsISO8601, IsDateString, Matches(INSTANT) or @Type(() => Date)', () => {
    expect(sourceFiles()).toContain('src/main.ts');
    expect(
      grepSources(
        /@IsISO8601\(|@IsDateString\(|Matches\(INSTANT|Type\(\(\) => Date\)/,
      ),
    ).toEqual([]);
  });

  it('every validated field documented as date-time or date carries IsInstant or IsOperationalDate, the reverse, and none is declared as Date', async () => {
    const fields = await validatedFields();
    const problems = fields.flatMap(({ field, rules, format, type }) => {
      const found: string[] = [];
      if (type === Date)
        found.push(
          `${field}: declared as Date (an instant arrives as a string)`,
        );
      for (const [wire, rule] of Object.entries(WIRE_RULE)) {
        if (format === wire && !rules.includes(rule))
          found.push(`${field}: format ${wire} without ${rule}`);
        if (rules.includes(rule) && format !== wire)
          found.push(`${field}: ${rule} documented as ${String(format)}`);
      }
      return found;
    });
    expect(problems).toEqual([]);
    const instants = fields
      .filter(({ rules }) => rules.includes('isInstant'))
      .map(({ field }) => field);
    const dates = fields
      .filter(({ rules }) => rules.includes('isOperationalDate'))
      .map(({ field }) => field);
    expect(instants).toEqual(
      expect.arrayContaining([
        'CreateProductionEventV2Dto.startTime',
        'LossStatementQueryDto.from',
        'ListQueryDto.to',
      ]),
    );
    expect(dates).toEqual(
      expect.arrayContaining(['ChangeRecordDto.changeDate', 'HolidayDto.date']),
    );
  });
});
