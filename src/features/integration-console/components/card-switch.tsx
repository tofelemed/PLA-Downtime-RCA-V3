import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export interface CardSwitchProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}

/** A switch with its words in a card head, beside the card's other filters (owner 14 Dec 2026: filters in the card head). */
export function CardSwitch({ id, label, checked, onChange }: CardSwitchProps) {
  return (
    <div className="flex h-7 items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <Label htmlFor={id} className="text-xs font-normal">
        {label}
      </Label>
    </div>
  );
}
