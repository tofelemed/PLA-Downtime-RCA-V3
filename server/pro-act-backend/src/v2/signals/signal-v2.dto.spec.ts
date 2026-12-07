import { rejectedFields } from '../../../test/support/dto-validation';
import { SignalV2WriteDto } from './signal-v2.dto';

const SIGNAL = {
  connectionId: '2f1b4a6e-1111-4c3d-8e9f-000000000001',
  name: 'Extruder1 rate',
  sourceKey: 'MRN.HDPE.EXT1.FQ1001.RATE',
  unitId: '2f1b4a6e-1111-4c3d-8e9f-000000000002',
  semanticType: 'rate',
};

/** P6 Task 6.4d (C07, review focus 5): a signal carries no expected cadence; the field is refused. */
describe('signal write DTO without cadenceSeconds', () => {
  it('the body without it is valid', async () => {
    expect(await rejectedFields(SignalV2WriteDto, SIGNAL)).toEqual([]);
  });

  it('a signal body with cadenceSeconds is 400 naming it', async () => {
    expect(
      await rejectedFields(SignalV2WriteDto, { ...SIGNAL, cadenceSeconds: 1 }),
    ).toEqual(['cadenceSeconds']);
  });
});
