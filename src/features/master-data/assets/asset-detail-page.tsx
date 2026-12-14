import { useNavigate, useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { StepForm, useSteps } from '@/features/ux-kit/step-form';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import type { MasterAssetView } from '../api/master-data-types';
import { ASSETS } from '../api/record-resource';
import type { RecordListLink } from '../hooks/record-save-result';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { useRecordBack } from '../hooks/use-record-back';
import { refusedOutcome, stepOfFields, useCreatedOutcome } from '../plant-equipment/create-outcome';
import { PlantEquipmentRecordPage, recordParentOf } from '../plant-equipment/plant-equipment-page';
import { useStepCreate } from '../plant-equipment/use-step-create';
import { ASSET_STEP_FIELDS, assetCreateSteps } from './asset-create-steps';
import { assetBodyOf, assetDraftOf, validateAsset, type AssetBody, type AssetDraft } from './asset-form-model';
import { AssetRecord } from './asset-record';

const LIST = { to: '/master-data/assets', label: 'Assets' };
/** opened from a unit's asset list or the plant hierarchy: the parent link, Cancel and "Back to" return there */
const ORIGINS = [
  { prefix: '/master-data/units', label: 'Production unit' },
  { prefix: '/setup/hierarchy', label: 'Plant hierarchy' },
];
const assetPath = (id: string) => `/master-data/assets/${id}`;

/**
 * `/master-data/assets/new` (optionally `?unitId=`, owner 14 Dec 2026): a step form — identity, classification, make and
 * location, review — then the success screen (View asset, the next setup page, Add another, the way back) or the failure
 * screen. The body is the create body as before (a new asset starts as Equipment, Active, criticality not set).
 */
function NewAssetForm({ back, unitId }: { back: RecordListLink; unitId: string }) {
  const navigate = useNavigate();
  const form = useStepCreate<AssetDraft, MasterAssetView, AssetBody>({ source: ASSETS, initial: assetDraftOf(null, unitId), validate: validateAsset, toCreate: assetBodyOf });
  const steps = assetCreateSteps(form);
  const state = useSteps(steps.length);
  const addAnother = () => {
    form.addAnother();
    state.goTo(0);
  };
  const backToForm = () => {
    form.clearFailure();
    state.goTo(stepOfFields(ASSET_STEP_FIELDS, steps.map((step) => step.key), form.errors));
  };
  const created = useCreatedOutcome({ source: ASSETS, kind: 'Asset', created: form.created, detailPath: assetPath, list: back, onAddAnother: addAnother });
  const cancel = async () => {
    if (await form.confirmLeave()) navigate(back.to);
  };
  return (
    <StepForm
      testId="asset-form"
      steps={steps}
      state={state}
      submitLabel="Create asset"
      onSubmit={() => void form.save()}
      submitting={form.saving}
      onCancel={() => void cancel()}
      outcome={created ?? refusedOutcome(form.failure, 'Asset', backToForm)}
    />
  );
}

/** "Plant & equipment › New asset" for master-data writers; anyone else who opens the address reads why not. */
function NewAssetPage({ back, parent }: { back: RecordListLink; parent: RecordListLink }) {
  const [params] = useLatestSearchParams();
  const canWrite = useMasterDataWriter();
  return (
    <PlantEquipmentRecordPage title="New asset" parent={parent} alsoAllowed={canWrite}>
      {canWrite ? <NewAssetForm back={back} unitId={params.get('unitId') ?? ''} /> : <DataState state="no-permission" detail="Your roles in this plant read assets; master-data writers add them." />}
    </PlantEquipmentRecordPage>
  );
}

/** `/master-data/assets/new` and `/master-data/assets/:assetId` (Configuration › Plant & equipment). */
export function AssetDetailPage() {
  const { assetId } = useParams<{ assetId: string }>();
  const back = useRecordBack(LIST, ORIGINS);
  const parent = recordParentOf(back, LIST);
  if (!assetId) return <NewAssetPage back={back} parent={parent} />;
  return <AssetRecord assetId={assetId} back={back} parent={parent} />;
}
