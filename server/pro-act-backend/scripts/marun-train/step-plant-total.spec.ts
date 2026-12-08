import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UnitPlantTotalVersionCreateDto } from '../../src/v2/units/unit-plant-total-v2.dto';
import { UnitV2CreateDto } from '../../src/v2/units/unit-v2.dto';
import { plantTotalChange, PlantTotalVersion } from './step-plant-total';
import { TIMES, UNIT } from './train-catalog';
import { LINE_UNITS } from './train-catalog-line';

const NOW = new Date('2026-12-08T09:00:00Z');
const UNIT_ID = '00000000-0000-4000-8000-000000000001';
let nextId = 0;

const approved = (
  countsInPlantTotal: boolean,
  effectiveFrom = '1970-01-01T00:00:00.000Z',
  effectiveTo: string | null = null,
): PlantTotalVersion => ({
  id: `v${(nextId += 1)}`,
  countsInPlantTotal,
  state: 'approved',
  effectiveFrom,
  effectiveTo,
});

const errorsOf = (dto: new () => object, body: object) =>
  validateSync(plainToInstance(dto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).map((e) => e.property);

describe('Marun plant total (owner 2026-12-08: only Extruder1 counts)', () => {
  it('the catalogue counts Extruder1 only (it owns the production account); POLY1, DRY1 and BAG1 are not counted', () => {
    const counted = [UNIT, ...LINE_UNITS]
      .filter((u) => u.countsInPlantTotal)
      .map((u) => u.code);
    expect(counted).toEqual(['Extruder1']);
    expect(LINE_UNITS.find((u) => u.code === 'BAG1')?.countsInPlantTotal).toBe(
      false,
    );
  });

  it('every unit body the seeder posts passes the create DTO, so a new plant has the setting from the start', () => {
    for (const spec of [UNIT, ...LINE_UNITS])
      expect(errorsOf(UnitV2CreateDto, { ...spec })).toEqual([]);
  });

  it('keeps a unit whose setting in force now and at commissioning already matches', () => {
    expect(plantTotalChange(UNIT_ID, true, [approved(true)], NOW)).toBeNull();
  });

  it('drafts a change from commissioning when the setting in force differs (existing plant, supersede path)', () => {
    const change = plantTotalChange(UNIT_ID, true, [approved(false)], NOW);
    expect(change?.retireIds).toEqual([]);
    expect(change?.draft).toMatchObject({
      unitId: UNIT_ID,
      countsInPlantTotal: true,
      effectiveFrom: TIMES.commissioningFrom,
    });
    expect(
      errorsOf(UnitPlantTotalVersionCreateDto, change?.draft ?? {}),
    ).toEqual([]);
  });

  it('retires an approved version that starts at or after commissioning with the old setting (it would overlap the new one)', () => {
    const before = approved(
      true,
      '1970-01-01T00:00:00.000Z',
      TIMES.commissioningFrom,
    );
    const wrong = approved(false, TIMES.commissioningFrom);
    const change = plantTotalChange(UNIT_ID, true, [before, wrong], NOW);
    expect(change?.retireIds).toEqual([wrong.id]);
    expect(change?.draft.effectiveFrom).toBe(TIMES.commissioningFrom);
  });

  it('drafts when only a later version matches, so the setting holds from the start of the setup', () => {
    const versions = [
      approved(false, '1970-01-01T00:00:00.000Z', '2026-12-09T02:30:00.000Z'),
      approved(true, '2026-12-09T02:30:00.000Z'),
    ];
    const change = plantTotalChange(UNIT_ID, true, versions, NOW);
    expect(change?.draft.effectiveFrom).toBe(TIMES.commissioningFrom);
    expect(change?.retireIds).toEqual([versions[1].id]);
  });

  it('ignores drafts and retired versions when reading the setting in force', () => {
    const versions: PlantTotalVersion[] = [
      approved(true),
      { ...approved(false), state: 'draft' },
      { ...approved(false), state: 'retired' },
    ];
    expect(plantTotalChange(UNIT_ID, true, versions, NOW)).toBeNull();
  });
});
