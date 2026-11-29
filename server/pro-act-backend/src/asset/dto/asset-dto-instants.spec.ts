import { rejectedFields } from '../../../test/support/dto-validation';
import { assetFieldsOf } from '../asset-fields';
import { CreateAssetDto } from './create-asset.dto';
import { UpdateAssetDto } from './update-asset.dto';

const UNIT = '2f1b4a6e-1111-4c3d-8e9f-000000000001';
const asset = { code: 'P-101', name: 'Feed pump', unitId: UNIT };

describe('v1 asset bodies (R4)', () => {
  it('refuses an offset-less or seconds-less maintenance instant naming the field', async () => {
    expect(
      await rejectedFields(CreateAssetDto, {
        ...asset,
        installationDate: '2026-11-03T06:00:00',
      }),
    ).toEqual(['installationDate']);
    expect(
      await rejectedFields(UpdateAssetDto, {
        lastMaintenanceDate: '2026-11-03T06:00+03:30',
        nextMaintenanceDate: '2026-12-03',
      }),
    ).toEqual(['lastMaintenanceDate', 'nextMaintenanceDate']);
  });

  it('accepts instants with seconds and an offset and stores them as Dates; null clears, absent stays absent', async () => {
    const body = {
      ...asset,
      installationDate: '2026-11-03T06:00:00+03:30',
      nextMaintenanceDate: null,
    };
    expect(await rejectedFields(CreateAssetDto, body)).toEqual([]);
    const fields = assetFieldsOf(body);
    expect(fields.installationDate).toEqual(new Date('2026-11-03T02:30:00Z'));
    expect(fields.nextMaintenanceDate).toBeNull();
    expect(fields).not.toHaveProperty('lastMaintenanceDate');
    expect(fields).toMatchObject(asset);
  });
});
