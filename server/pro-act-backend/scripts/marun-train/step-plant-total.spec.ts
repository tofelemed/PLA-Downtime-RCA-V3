import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UnitPlantTotalVersionCreateDto } from '../../src/v2/units/unit-plant-total-v2.dto';
import { UnitV2CreateDto } from '../../src/v2/units/unit-v2.dto';
import { plantTotalDraft, PlantTotalVersion } from './step-plant-total';
import { TIMES, UNIT } from './train-catalog';
import { LINE_UNITS } from './train-catalog-line';

const NOW = new Date('2026-12-08T09:00:00Z');
const UNIT_ID = '00000000-0000-4000-8000-000000000001';

const approved = (
  countsInPlantTotal: boolean,
  effectiveFrom = '1970-01-01T00:00:00.000Z',
  effectiveTo: string | null = null,
): PlantTotalVersion => ({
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

describe('Marun plant total (owner 2026-12-08: only BAG1 counts)', () => {
  it('the catalogue counts BAG1 only; Extruder1, POLY1 and DRY1 feed it and are not counted', () => {
    const counted = [UNIT, ...LINE_UNITS]
      .filter((u) => u.countsInPlantTotal)
      .map((u) => u.code);
    expect(counted).toEqual(['BAG1']);
    expect(UNIT.countsInPlantTotal).toBe(false);
  });

  it('every unit body the seeder posts passes the create DTO, so a new plant has the setting from the start', () => {
    for (const spec of [UNIT, ...LINE_UNITS])
      expect(errorsOf(UnitV2CreateDto, { ...spec })).toEqual([]);
  });

  it('keeps a unit whose setting in force now and at commissioning already matches', () => {
    expect(plantTotalDraft(UNIT_ID, false, [approved(false)], NOW)).toBeNull();
  });

  it('drafts a change from commissioning when the setting in force differs (existing plant, supersede path)', () => {
    const draft = plantTotalDraft(UNIT_ID, false, [approved(true)], NOW);
    expect(draft).toMatchObject({
      unitId: UNIT_ID,
      countsInPlantTotal: false,
      effectiveFrom: TIMES.commissioningFrom,
    });
    expect(errorsOf(UnitPlantTotalVersionCreateDto, draft ?? {})).toEqual([]);
  });

  it('drafts when only a later version matches, so the setting holds from the start of the setup', () => {
    const versions = [
      approved(true, '1970-01-01T00:00:00.000Z', '2026-12-09T02:30:00.000Z'),
      approved(false, '2026-12-09T02:30:00.000Z'),
    ];
    expect(plantTotalDraft(UNIT_ID, false, versions, NOW)?.effectiveFrom).toBe(
      TIMES.commissioningFrom,
    );
  });

  it('ignores drafts and retired versions when reading the setting in force', () => {
    const versions: PlantTotalVersion[] = [
      approved(false),
      { ...approved(true), state: 'draft' },
      { ...approved(true), state: 'retired' },
    ];
    expect(plantTotalDraft(UNIT_ID, false, versions, NOW)).toBeNull();
  });
});
