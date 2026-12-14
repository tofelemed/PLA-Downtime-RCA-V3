import { useId } from 'react';
import type { BrandingInput } from '@/api/v2/types/administration';
import { Input } from '@/features/ux-kit/controls/input';
import { FormField } from '../shared/form-field';
import { ImageField } from './image-field';

/**
 * Owner D3 / D4-3 (11 Nov 2026): every color, branding included, comes from the Traverse design system. The color
 * settings are shown, not edited; their stored values are saved back unchanged.
 */
export const DESIGN_SYSTEM_COLORS = 'Colors come from the Traverse design system.';

/** Initials and the frame, on hover (owner 14 Dec 2026: no hint text under fields). */
export const INITIALS_RULE = 'Shown when there is no logo; up to 4 letters; empty = the first letters of the name.';
export const FRAME_RULE = 'The header shows the logo frame at most 48 px.';

export type FrameKey = 'logoSize' | 'logoBorderRadius' | 'logoContainerSize' | 'logoContainerRadius' | 'logoContainerPadding' | 'logoBackgroundOpacity';
export interface NumberSpec {
  key: FrameKey;
  label: string;
  min: number;
  max: number;
  step?: number;
}
/** Label and the server's limits (`BrandingV2Dto`), so a value out of range is caught before saving. */
export const FRAME_FIELDS: readonly NumberSpec[] = [
  { key: 'logoSize', label: 'Logo size (px)', min: 8, max: 256 },
  { key: 'logoContainerSize', label: 'Logo frame size (px)', min: 8, max: 256 },
  { key: 'logoBorderRadius', label: 'Logo corner radius (px)', min: 0, max: 128 },
  { key: 'logoContainerRadius', label: 'Frame corner radius (px)', min: 0, max: 128 },
  { key: 'logoContainerPadding', label: 'Frame padding (px)', min: 0, max: 64 },
];
export const OPACITY: NumberSpec = { key: 'logoBackgroundOpacity', label: 'Frame background opacity (0–1)', min: 0, max: 1, step: 0.05 };

export interface BrandingFieldsProps {
  draft: BrandingInput;
  set: (patch: Partial<BrandingInput>) => void;
}

/** Whether a frame value lies outside the server's limits (Save stays open; the field says the range). */
export const outsideOf = (field: NumberSpec, value: number | undefined) => value !== undefined && (value < field.min || value > field.max);

function BrandingNumber({ field, draft, set }: BrandingFieldsProps & { field: NumberSpec }) {
  const id = useId();
  const value = draft[field.key];
  return (
    <FormField htmlFor={id} label={field.label} error={outsideOf(field, value) ? `Enter ${field.min}–${field.max}.` : null}>
      <Input id={id} type="number" className="w-28" min={field.min} max={field.max} step={field.step ?? 1} value={value ?? ''} onChange={(e) => set({ [field.key]: e.target.value === '' ? undefined : Number(e.target.value) })} />
    </FormField>
  );
}

/** Name: application name, subtitle, initials (a cleared subtitle or initials stays empty). */
export function NameFields({ draft, set }: BrandingFieldsProps) {
  const ids = { name: useId(), subtitle: useId(), initials: useId() };
  return (
    <div className="flex flex-col gap-4" data-testid="branding-name-fields">
      <FormField htmlFor={ids.name} label="Application name" required error={draft.appName.trim() ? null : 'Enter a name.'}>
        <Input id={ids.name} className="w-80 max-w-full" value={draft.appName} maxLength={80} onChange={(e) => set({ appName: e.target.value })} />
      </FormField>
      <FormField htmlFor={ids.subtitle} label="Subtitle">
        <Input id={ids.subtitle} className="w-80 max-w-full" value={draft.appSubtitle ?? ''} maxLength={120} onChange={(e) => set({ appSubtitle: e.target.value })} />
      </FormField>
      <FormField htmlFor={ids.initials} label="Initials">
        <Input id={ids.initials} title={INITIALS_RULE} className="w-20" value={draft.logoInitials ?? ''} maxLength={4} onChange={(e) => set({ logoInitials: e.target.value })} />
      </FormField>
    </div>
  );
}

/** Logo and browser icon: an address or an uploaded file each, with its preview. */
export function ImageFields({ draft, set }: BrandingFieldsProps) {
  return (
    <div className="flex flex-col gap-4" data-testid="branding-image-fields">
      <ImageField label="Logo" value={draft.logoUrl ?? ''} disabled={false} onChange={(logoUrl) => set({ logoUrl })} />
      <ImageField label="Browser icon" value={draft.faviconUrl ?? ''} disabled={false} onChange={(faviconUrl) => set({ faviconUrl })} />
    </div>
  );
}

/** Logo frame: the five sizes within the server's limits. */
export function FrameFields(props: BrandingFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2" data-testid="branding-frame-fields">
      {FRAME_FIELDS.map((field) => (
        <BrandingNumber key={field.key} {...props} field={field} />
      ))}
    </div>
  );
}
