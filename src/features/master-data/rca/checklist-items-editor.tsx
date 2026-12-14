import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { IconButton } from '@/features/ux-kit/icon-button';
import { ActionIcon, UiIcon } from '@/lib/icons';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface ChecklistItemsEditorProps {
  items: string[];
  onChange: (items: string[]) => void;
  disabled: boolean;
}

const move = (items: string[], index: number, delta: number): string[] => {
  const target = index + delta;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};

/** The ordered checklist items: add (Enter or button), edit in place, reorder and remove. */
export function ChecklistItemsEditor({ items, onChange, disabled }: ChecklistItemsEditorProps) {
  const { number } = useNumberFormat();
  const [text, setText] = useState('');
  const add = () => {
    const item = text.trim();
    if (!item) return;
    onChange([...items, item]);
    setText('');
  };
  return (
    <fieldset className="space-y-3">
      {/* the Items card names the list (page 54 ruling 15): the legend is for screen readers */}
      <legend className="sr-only">Items</legend>
      {items.length === 0 && <p className="text-[13px] text-muted-foreground">No items yet.</p>}
      <ol className="space-y-2">
        {items.map((item, index) => (
          <li key={`${index}-${item}`} className="flex items-center gap-1">
            <span className="w-6 text-right text-[13px] text-muted-foreground">{number(index + 1)}.</span>
            <Input
              aria-label={`Item ${index + 1}`}
              defaultValue={item}
              className="max-w-xl"
              disabled={disabled}
              onBlur={(event) => event.target.value.trim() && onChange(items.map((entry, at) => (at === index ? event.target.value.trim() : entry)))}
            />
            {!disabled && (
              <>
                <IconButton icon={UiIcon.chevronDown} className="rotate-180" label={`Move item ${index + 1} up`} disabled={index === 0} onClick={() => onChange(move(items, index, -1))} />
                <IconButton icon={UiIcon.chevronDown} label={`Move item ${index + 1} down`} disabled={index === items.length - 1} onClick={() => onChange(move(items, index, 1))} />
                <IconButton icon={ActionIcon.remove} label={`Remove item ${index + 1}`} onClick={() => onChange(items.filter((_, at) => at !== index))} />
              </>
            )}
          </li>
        ))}
      </ol>
      {!disabled && (
        <div className="flex items-end gap-2">
          <div className="w-full max-w-xl space-y-1.5">
            <Label htmlFor="new-item">New item</Label>
            <Input
              id="new-item"
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  add();
                }
              }}
            />
          </div>
          <Button type="button" variant="secondary" onClick={add} disabled={!text.trim()} title={text.trim() ? undefined : 'Type the item first.'}>
            Add item
          </Button>
        </div>
      )}
    </fieldset>
  );
}
