import { useState, type ReactNode } from 'react';
import { useBranding } from '@/api/v2/queries/administration-config';
import type { BrandingView } from '@/api/v2/types/administration';
import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { CardEditButton } from '@/features/settings/card-edit-button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { DESIGN_SYSTEM_COLORS, FRAME_FIELDS, OPACITY } from './branding-fields';
import { BrandingEditDialog, type BrandingPart } from './branding-edit-dialog';
import { frameHelp } from './branding-help';

/** An image fact: its small preview and whether it is an upload or an address; empty reads "Not set". */
function imageFact(label: string, value: string | undefined): RecordFact {
  if (!value) return { label, value: '' };
  const inline = value.startsWith('data:');
  return {
    label,
    value: (
      <span className="inline-flex min-w-0 items-center gap-2">
        <img src={value} alt={`${label} preview`} className="h-6 w-6 shrink-0 rounded border object-contain" />
        <span className="min-w-0 truncate" title={inline ? undefined : value}>{inline ? 'Uploaded image' : value}</span>
      </span>
    ),
  };
}

/** A stored color: its swatch (the stored value, shown as data) and the value; the design system draws the app. */
function colorFact(label: string, value: string | null | undefined): RecordFact {
  if (!value) return { label, value: '' };
  return {
    label,
    value: (
      <span className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="h-3.5 w-3.5 rounded-sm border" style={{ backgroundColor: value }} />
        <span className="font-mono">{value}</span>
      </span>
    ),
  };
}

const numberText = (value: number | undefined) => (value === undefined || value === null ? '' : String(value));

interface CardProps {
  title: string;
  part?: BrandingPart;
  facts: readonly RecordFact[];
  onEdit: (part: BrandingPart) => void;
  help?: ReturnType<typeof frameHelp>;
  notice?: ReactNode;
}

/** One branding card: label + value rows, "Edit" (small, grey) at the end of its head. */
function BrandingCard({ title, part, facts, onEdit, help, notice }: CardProps) {
  const edit = part ? <CardEditButton label={`Edit ${title.toLowerCase()}`} blockedReason={null} onClick={() => onEdit(part)} testId={`branding-edit-${part}`} /> : undefined;
  return (
    <Section framed title={title} help={help} notices={notice} actions={edit} actionsBesideHelp attributes={{ 'data-testid': `branding-card-${part ?? 'colors'}` }}>
      <RecordFacts facts={facts} oneColumn />
    </Section>
  );
}

function BrandingCards({ view }: { view: BrandingView }) {
  const [editing, setEditing] = useState<BrandingPart | null>(null);
  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-2" data-testid="branding">
      <BrandingCard title="Name" part="name" onEdit={setEditing} facts={[{ label: 'Application name', value: view.appName }, { label: 'Subtitle', value: view.appSubtitle ?? '' }, { label: 'Initials', value: view.logoInitials ?? '' }]} />
      <BrandingCard title="Logo and browser icon" part="images" onEdit={setEditing} facts={[imageFact('Logo', view.logoUrl), imageFact('Browser icon', view.faviconUrl)]} />
      <BrandingCard title="Logo frame" part="frame" onEdit={setEditing} help={frameHelp()} facts={FRAME_FIELDS.map((field) => ({ label: field.label, value: numberText(view[field.key]) }))} />
      <BrandingCard
        title="Colors"
        onEdit={setEditing}
        notice={<WarnGlyph text={DESIGN_SYSTEM_COLORS} testId="branding-colors-notice" />}
        facts={[colorFact('Primary color', view.primaryColor), colorFact('Secondary color', view.secondaryColor), { label: OPACITY.label, value: numberText(view.logoBackgroundOpacity) }]}
      />
      {editing && <BrandingEditDialog key={editing} view={view} part={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/**
 * Admin panel › Branding (super administrators; owner 14 Dec 2026): the application name, logo, frame and colors for
 * every plant as label + value cards, two a row; each card's "Edit" opens its fields in a dialog. The colors are shown,
 * not edited (one "!"); Reset to defaults sits top right in the page header.
 */
export function BrandingSection() {
  const branding = useBranding();
  if (!branding.data) return <DataState state={dataStateOf(branding)} error={branding.error} onRetry={() => void branding.refetch()} />;
  return <BrandingCards view={branding.data} />;
}
