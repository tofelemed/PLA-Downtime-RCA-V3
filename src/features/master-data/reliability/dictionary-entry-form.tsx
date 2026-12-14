import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { useCreateDictionaryEntry } from '@/api/v2/queries/failure-dictionary';
import { DICTIONARY_KIND_LABELS, type DictionaryKind } from '@/api/v2/types/failure-dictionary';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { cn } from '@/lib/utils';
import { GATEWAY_CODE_LABEL, nameWithFollowingCode, needsTypedCode, TYPE_GATEWAY_CODE_HINT } from '@/features/ux-kit/format/gateway-code';

/** Why "Add entry" is disabled while the code or the name is empty (page 50 ruling 31). */
const ADD_REASON = 'Enter the name and the gateway code first.';
/** S6 (owner 10 Dec 2026): events store failure codes by code, so the code is the key the gateway sends */
const CODE_HINT = 'Proposed from the name; change it to the code the gateway sends. Unique in this list.';

const KINDS = Object.keys(DICTIONARY_KIND_LABELS) as DictionaryKind[];
const CLASS_BOUND = new Set<DictionaryKind>(['maintainable_item', 'failure_mode']);

interface Draft {
  kind: DictionaryKind;
  equipmentClass: string;
  code: string;
  name: string;
  assetTypes: string;
  isPending: boolean;
}

const EMPTY: Draft = { kind: 'equipment_class', equipmentClass: '', code: '', name: '', assetTypes: '', isPending: false };

export interface DictionaryEntryFormProps {
  classes: readonly string[];
  /** in the header's "Add entry" dialog: "Add entry" closes it, "Save and add another" keeps it open for the next one */
  onAdded?: () => void;
  /** in the dialog: Cancel left of the primary buttons */
  onCancel?: () => void;
}

/**
 * Adds one entry; the server checks the class and refuses a code already in force (409). Success: a toast
 * and empty code / name fields (list and class stay for the next entry), then `onAdded` unless the user
 * chose "Save and add another"; a refusal: the red alert on top, the input kept.
 */
export function DictionaryEntryForm({ classes, onAdded, onCancel }: DictionaryEntryFormProps) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const command = useCreateDictionaryEntry();
  const feedback = useSaveFeedback();
  const filled = Boolean(draft.code.trim() && draft.name.trim());
  const ready = filled && !command.isPending;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const submit = async (another = false) => {
    try {
      await feedback.run(() => command.submit({
        kind: draft.kind,
        code: draft.code.trim(),
        name: draft.name.trim(),
        ...(CLASS_BOUND.has(draft.kind) && draft.equipmentClass ? { equipmentClass: draft.equipmentClass } : {}),
        ...(draft.kind === 'equipment_class' ? { assetTypes: draft.assetTypes.split(';').map((t) => t.trim()).filter(Boolean) } : {}),
        isPending: draft.isPending,
      }), 'Entry added');
      setDraft({ ...EMPTY, kind: draft.kind, equipmentClass: draft.equipmentClass });
      if (!another) onAdded?.();
    } catch {
      // the alert above the fields explains the refusal; the input stays for a correction
    }
  };
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void submit(); }} data-testid="dictionary-entry-form">
      <div className="sm:col-span-2 empty:hidden">{feedback.alert}</div>
      <div className="space-y-1">
        <Label htmlFor="entry-kind">List</Label>
        <select id="entry-kind" className={cn(FORM_SELECT_CLASS, 'w-auto')} value={draft.kind} onChange={(e) => set('kind', e.target.value as DictionaryKind)}>
          {KINDS.map((k) => <option key={k} value={k}>{DICTIONARY_KIND_LABELS[k]}</option>)}
        </select>
      </div>
      {CLASS_BOUND.has(draft.kind) && (
        <div className="space-y-1">
          <Label htmlFor="entry-class">Equipment class</Label>
          <select id="entry-class" className={cn(FORM_SELECT_CLASS, 'w-auto')} value={draft.equipmentClass} onChange={(e) => set('equipmentClass', e.target.value)}>
            <option value="">Every class</option>
            {classes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      )}
      {draft.kind === 'equipment_class' && (
        <div className="space-y-1">
          <Label htmlFor="entry-asset-types">Asset types (separated by ;)</Label>
          <Input id="entry-asset-types" value={draft.assetTypes} onChange={(e) => set('assetTypes', e.target.value)} />
        </div>
      )}
      <div className="space-y-1">
        <Label htmlFor="entry-name">Name</Label>
        <Input id="entry-name" value={draft.name} maxLength={255} onChange={(e) => setDraft((d) => ({ ...d, ...nameWithFollowingCode(d, e.target.value) }))} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="entry-code">{GATEWAY_CODE_LABEL}</Label>
        {/* owner 14 Dec 2026: no hint under the field, it reads on hover */}
        <Input id="entry-code" className="w-48 font-mono" value={draft.code} maxLength={50} title={needsTypedCode(draft) ? TYPE_GATEWAY_CODE_HINT : CODE_HINT} onChange={(e) => set('code', e.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" checked={draft.isPending} onChange={(e) => set('isPending', e.target.checked)} />
        Pending (failure not known yet)
      </label>
      <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
        <DisabledReason id="entry-add-reason" reason={filled ? null : ADD_REASON} />
        {onCancel && <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>}
        {onAdded && <Button type="button" variant="secondary" disabled={!ready} aria-describedby={filled ? undefined : 'entry-add-reason'} onClick={() => void submit(true)}>Save and add another</Button>}
        <Button type="submit" disabled={!ready} aria-describedby={filled ? undefined : 'entry-add-reason'}>Add entry</Button>
      </div>
    </form>
  );
}
