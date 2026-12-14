import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { friendlyToastContent } from '@/features/ux-kit/errors';
import { useToast } from '@/hooks/use-toast';
import type { MasterProductView } from '../api/master-data-types';
import { usePlantEnablement } from './use-plant-enablement';

/**
 * 5.3a: "Enabled at this plant" on an organisation product, for product writers. Profiles and plans of this plant can
 * choose the grade only while it is enabled; refusals (an approved profile or plan uses it) are shown as a toast.
 */
export function PlantEnablementSwitch({ product }: { product: MasterProductView }) {
  const { toast } = useToast();
  const enablement = usePlantEnablement();
  const change = async (enabled: boolean) => {
    try {
      await enablement.submit({ product, enabled });
      toast({ title: enabled ? 'Grade enabled at this plant' : 'Grade disabled at this plant' });
    } catch (error) {
      toast({ ...friendlyToastContent(error), variant: 'destructive' });
    }
  };
  return (
    <div className="flex items-center gap-2">
      <Switch
        id="plant-enablement"
        checked={product.enabledAtPlant}
        disabled={enablement.isPending || !product.isActive}
        onCheckedChange={(enabled) => void change(enabled)}
      />
      {/* the fact's label names it on screen */}
      <Label htmlFor="plant-enablement" className="sr-only">
        Enabled at this plant
      </Label>
      <span aria-hidden="true">{product.enabledAtPlant ? 'Yes' : 'No'}</span>
    </div>
  );
}
