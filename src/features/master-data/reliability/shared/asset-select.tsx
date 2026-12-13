import { Label } from '@/components/ui/label';
import { RequiredMarker } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { SELECT_CLASS, useAssetLookup } from './use-asset-lookup';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface AssetSelectProps {
  id: string;
  label: string;
  value: string;
  onChange: (assetId: string) => void;
  /** a first "Every asset" choice that emits '' (list filters) */
  allowAll?: boolean;
  /** opt-in `form`: the 40 px height of a form's inputs (pages 43–63 C-2); default `band`, 36 px (list filters) */
  size?: 'band' | 'form';
  /** opt-in: the field's required marker (a form's mandatory asset, page 47 ruling 24) */
  required?: boolean;
}

/** The plant's active assets as a labelled select. */
export function AssetSelect({ id, label, value, onChange, allowAll, size = 'band', required }: AssetSelectProps) {
  const { assets, isLoading } = useAssetLookup();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <RequiredMarker />}
      </Label>
      <select id={id} aria-required={required || undefined} className={size === 'form' ? FORM_SELECT_CLASS : SELECT_CLASS} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allowAll ? 'Every asset' : isLoading ? 'Loading assets…' : 'Choose an asset'}</option>
        {assets.map((a) => <option key={a.id} value={a.id}>{codeNameLabel(a)}</option>)}
      </select>
    </div>
  );
}
