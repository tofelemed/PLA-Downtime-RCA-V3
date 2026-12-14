import { useNavigate, useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { StepForm, useSteps } from '@/features/ux-kit/step-form';
import type { MasterUnitView } from '../api/master-data-types';
import { UNITS } from '../api/record-resource';
import type { RecordListLink } from '../hooks/record-save-result';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { useRecordBack } from '../hooks/use-record-back';
import { refusedOutcome, stepOfFields, useCreatedOutcome } from '../plant-equipment/create-outcome';
import { PlantEquipmentRecordPage, recordParentOf } from '../plant-equipment/plant-equipment-page';
import { useStepCreate } from '../plant-equipment/use-step-create';
import { UNIT_STEP_FIELDS, unitCreateSteps } from './unit-create-steps';
import { unitBodyOf, unitDraftOf, validateUnit, type UnitBody, type UnitDraft } from './unit-form-model';
import { UnitRecord, useSiteOfPlant } from './unit-record';

const LIST = { to: '/master-data/units', label: 'Production units' };
/** "Add unit" / "Open" in the plant hierarchy: the parent link, Cancel and "Back to" return there */
const ORIGINS = [{ prefix: '/setup/hierarchy', label: 'Plant hierarchy' }];
const unitPath = (id: string) => `/master-data/units/${id}`;

/**
 * `/master-data/units/new` (owner 14 Dec 2026): "Plant & equipment › New unit" as a step form — the unit, its site and
 * plant total, the review — then the success screen (View unit, the next setup page, Add another, the way back) or the
 * failure screen (the reason and the way back to the step with the refused field). A new unit's site is sent only when
 * the selected plant is known to have it (after a plant switch the other plant's site would be refused); the body is
 * the create body as before.
 */
function NewUnitForm({ back }: { back: RecordListLink }) {
  const navigate = useNavigate();
  const siteOfPlant = useSiteOfPlant();
  const form = useStepCreate<UnitDraft, MasterUnitView, UnitBody>({
    source: UNITS,
    initial: unitDraftOf(null),
    validate: validateUnit,
    toCreate: (draft) => unitBodyOf({ ...draft, siteId: siteOfPlant(draft.siteId) }),
  });
  const steps = unitCreateSteps(form);
  const state = useSteps(steps.length);
  const addAnother = () => {
    form.addAnother();
    state.goTo(0);
  };
  const backToForm = () => {
    form.clearFailure();
    state.goTo(stepOfFields(UNIT_STEP_FIELDS, steps.map((step) => step.key), form.errors));
  };
  const created = useCreatedOutcome({ source: UNITS, kind: 'Unit', created: form.created, detailPath: unitPath, list: back, onAddAnother: addAnother });
  const cancel = async () => {
    if (await form.confirmLeave()) navigate(back.to);
  };
  return (
    <StepForm
      testId="unit-form"
      steps={steps}
      state={state}
      submitLabel="Create unit"
      onSubmit={() => void form.save()}
      submitting={form.saving}
      onCancel={() => void cancel()}
      outcome={created ?? refusedOutcome(form.failure, 'Unit', backToForm)}
    />
  );
}

/** "New unit" for master-data writers; anyone else who opens the address reads why not. */
function NewUnitPage({ back, parent }: { back: RecordListLink; parent: RecordListLink }) {
  const canWrite = useMasterDataWriter();
  return (
    <PlantEquipmentRecordPage title="New unit" parent={parent}>
      {canWrite ? <NewUnitForm back={back} /> : <DataState state="no-permission" detail="Your roles in this plant read units; master-data administrators add them." />}
    </PlantEquipmentRecordPage>
  );
}

/** `/master-data/units/new` and `/master-data/units/:unitId` (Configuration › Plant & equipment). */
export function UnitDetailPage() {
  const { unitId } = useParams<{ unitId: string }>();
  const back = useRecordBack(LIST, ORIGINS);
  const parent = recordParentOf(back, LIST);
  if (!unitId) return <NewUnitPage back={back} parent={parent} />;
  return <UnitRecord unitId={unitId} back={back} parent={parent} />;
}
