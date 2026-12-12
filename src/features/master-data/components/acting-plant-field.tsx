import { useState } from 'react';
import type { DirectoryPlant } from '@/api/v2/types/plant-directory';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { usePlantDirectory, type PlantDirectory } from '@/features/plant-selector/use-plant-directory';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { ReadOnlyField } from './read-only-field';

export interface ActingPlantFieldProps {
  /** create forms: the plant can be switched here; edit forms show it read-only (a record never moves plant) */
  editable: boolean;
  /** after a confirmed switch: reset the fields that depend on the plant (e.g. an asset's unit) */
  onSwitched?: () => void;
  /**
   * opt-in (create forms): the field's sentence as a hint under it instead of the ⓘ beside the label (page 46 ruling 5:
   * "The unit is created in this plant, the one selected in the header.")
   */
  hint?: string;
}

const ID = 'acting-plant';
const HINT_ID = 'acting-plant-hint';

/** "Organization › Plant" of the header selection. */
function usePlantLabel(): string {
  const { selection } = usePlantSelection();
  const plant = selection?.tenant?.name ?? 'No plant selected';
  return selection?.organization?.name ? `${selection.organization.name} › ${plant}` : plant;
}

/** An existing record's plant, read-only like the form's other read-only values (page 47 ruling 11). */
function ReadOnlyPlant() {
  return <ReadOnlyField label="Plant" value={usePlantLabel()} />;
}

function PlantOptions({ directory }: { directory: PlantDirectory }) {
  return (
    <SelectContent>
      {directory.organizations.map((organization) => (
        <SelectGroup key={organization.id}>
          <SelectLabel>{organization.name}</SelectLabel>
          {directory.tenants.filter((plant) => plant.organizationId === organization.id).map((plant) => (
            <SelectItem key={plant.id} value={plant.id}>{plant.name}</SelectItem>
          ))}
        </SelectGroup>
      ))}
    </SelectContent>
  );
}

/**
 * The plant a new master-data record is created in: the plant selected in the header (the server takes it
 * from the request). Choosing another plant here switches the header selection after a confirmation, so the
 * form's lookups reload for that plant (owner decision 22 Oct 2026). Its explanation lives in the card's help, not
 * an ⓘ (page 47 ruling 18); an existing record shows its plant read-only.
 */
export function ActingPlantField({ editable, onSwitched, hint }: ActingPlantFieldProps) {
  const directory = usePlantDirectory();
  const { selection, setSelection } = usePlantSelection();
  // the target stays set while the dialog closes, so its text does not change during the animation
  const [target, setTarget] = useState<DirectoryPlant | null>(null);
  const [confirming, setConfirming] = useState(false);
  if (!editable) return <ReadOnlyPlant />;
  const currentId = selection?.tenant?.id;
  const choose = (id: string) => {
    const plant = directory.tenants.find((entry) => entry.id === id);
    if (!plant || id === currentId) return;
    setTarget(plant);
    setConfirming(true);
  };
  const confirm = () => {
    if (!target) return;
    setSelection({ organization: directory.organizations.find((org) => org.id === target.organizationId), tenant: target });
    onSwitched?.();
  };
  const name = target?.name ?? '';
  return (
    <div className="space-y-1.5">
      <Label htmlFor={ID}>Plant</Label>
      <Select value={currentId} onValueChange={choose} disabled={directory.isLoading}>
        <SelectTrigger id={ID} aria-describedby={hint ? HINT_ID : undefined}>
          <SelectValue placeholder={directory.isLoading ? 'Loading plants…' : 'Choose a plant'} />
        </SelectTrigger>
        <PlantOptions directory={directory} />
      </Select>
      {hint && <p id={HINT_ID} className="text-xs text-muted-foreground">{hint}</p>}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Switch the selected plant to ${name}?`}
        description={`The record will be created in ${name} and the whole app switches to ${name}.`}
        confirmLabel={`Switch to ${name}`}
        onConfirm={confirm}
      />
    </div>
  );
}
