import { useId } from 'react';
import type { BrandingInput } from '@/api/v2/types/administration';
import { Input } from '@/components/ui/input';
import { FormPart } from '@/features/ux-kit/form-part';
import { FormField } from '../shared/form-field';
import { ImageField } from './image-field';

/**
 * Owner D3 / D4-3 (11 Nov 2026): every colour, branding included, comes from the Traverse design system. The
 * colour settings stay on the form, disabled with this reason; their stored values are saved back unchanged.
 */
export const DESIGN_SYSTEM_COLOURS = 'Colours come from the Traverse design system.';

type NumberKey = 'logoSize' | 'logoBorderRadius' | 'logoContainerSize' | 'logoContainerRadius' | 'logoContainerPadding' | 'logoBackgroundOpacity';
interface NumberSpec {
  key: NumberKey;
  label: string;
  min: number;
  max: number;
  step?: number;
}
/** Label and the server's limits (`BrandingV2Dto`), so a value out of range is caught before saving. */
const FRAME_FIELDS: readonly NumberSpec[] = [
  { key: 'logoSize', label: 'Logo size (px)', min: 8, max: 256 },
  { key: 'logoContainerSize', label: 'Logo frame size (px)', min: 8, max: 256 },
  { key: 'logoBorderRadius', label: 'Logo corner radius (px)', min: 0, max: 128 },
  { key: 'logoContainerRadius', label: 'Frame corner radius (px)', min: 0, max: 128 },
  { key: 'logoContainerPadding', label: 'Frame padding (px)', min: 0, max: 64 },
];
const OPACITY: NumberSpec = { key: 'logoBackgroundOpacity', label: 'Frame background opacity (0–1)', min: 0, max: 1, step: 0.05 };

export interface BrandingFieldsProps {
  draft: BrandingInput;
  set: (patch: Partial<BrandingInput>) => void;
}

function BrandingNumber({ field, draft, set, describedBy }: BrandingFieldsProps & { field: NumberSpec; describedBy?: string }) {
  const id = useId();
  const value = draft[field.key];
  const outside = value !== undefined && (value < field.min || value > field.max);
  return (
    <FormField htmlFor={id} label={field.label} error={outside ? `Enter ${field.min}–${field.max}.` : null}>
      <Input id={id} className="h-10" type="number" min={field.min} max={field.max} step={field.step ?? 1} disabled={Boolean(describedBy)} aria-describedby={describedBy} value={value ?? ''} onChange={(e) => set({ [field.key]: e.target.value === '' ? undefined : Number(e.target.value) })} />
    </FormField>
  );
}

/** Name: application name, subtitle, initials (a cleared subtitle or initials stays empty). */
function NamePart({ draft, set }: BrandingFieldsProps) {
  const ids = { name: useId(), subtitle: useId(), initials: useId() };
  return (
    <FormPart title="Name">
      <FormField htmlFor={ids.name} label="Application name" required error={draft.appName.trim() ? null : 'Enter a name.'}>
        <Input id={ids.name} className="h-10" value={draft.appName} maxLength={80} onChange={(e) => set({ appName: e.target.value })} />
      </FormField>
      <FormField htmlFor={ids.subtitle} label="Subtitle">
        <Input id={ids.subtitle} className="h-10" value={draft.appSubtitle ?? ''} maxLength={120} onChange={(e) => set({ appSubtitle: e.target.value })} />
      </FormField>
      <FormField htmlFor={ids.initials} label="Initials">
        <Input id={ids.initials} className="h-10" value={draft.logoInitials ?? ''} maxLength={4} onChange={(e) => set({ logoInitials: e.target.value })} />
      </FormField>
    </FormPart>
  );
}

/** Colours: the two colours and the frame's background opacity, disabled, with the reason once (ruling 13). */
function ColoursPart(props: BrandingFieldsProps) {
  const { draft } = props;
  const ids = { hint: useId(), primary: useId(), secondary: useId() };
  return (
    <FormPart title="Colours">
      <p id={ids.hint} className="text-sm text-muted-foreground sm:col-span-2">
        {DESIGN_SYSTEM_COLOURS}
      </p>
      <FormField htmlFor={ids.primary} label="Primary color">
        <Input id={ids.primary} type="color" className="h-10" disabled aria-describedby={ids.hint} value={draft.primaryColor ?? ''} readOnly />
      </FormField>
      <FormField htmlFor={ids.secondary} label="Secondary color">
        <Input id={ids.secondary} type="color" className="h-10" disabled aria-describedby={ids.hint} value={draft.secondaryColor ?? ''} readOnly />
      </FormField>
      <BrandingNumber {...props} field={OPACITY} describedBy={ids.hint} />
    </FormPart>
  );
}

/** The branding form's titled parts at 40 px: Name · Logo and browser icon · Logo frame · Colours (page 62 ruling 13). */
export function BrandingFields(props: BrandingFieldsProps) {
  const { draft, set } = props;
  return (
    <div className="max-w-3xl space-y-4">
      <NamePart {...props} />
      <FormPart title="Logo and browser icon">
        <ImageField label="Logo" value={draft.logoUrl ?? ''} disabled={false} onChange={(logoUrl) => set({ logoUrl })} />
        <ImageField label="Browser icon" value={draft.faviconUrl ?? ''} disabled={false} onChange={(faviconUrl) => set({ faviconUrl })} />
      </FormPart>
      <FormPart title="Logo frame">
        {FRAME_FIELDS.map((field) => (
          <BrandingNumber key={field.key} {...props} field={field} />
        ))}
      </FormPart>
      <ColoursPart {...props} />
    </div>
  );
}
