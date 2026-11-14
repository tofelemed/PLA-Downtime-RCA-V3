import { Link } from 'react-router-dom';
import type { AttributeDefinitionView } from '@/api/v2/types/administration';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { ATTRIBUTE_ENTITY_LABELS, ATTRIBUTE_SCOPE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { attributesListOf } from './attribute-form-model';

/** The band's main exit: outlined, with ↗ (owner band pattern). */
const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';

export const SHARED_NOTE = 'This attribute is shared with other plants; only a super administrator can change it.';

/**
 * The attribute page's read-only band (page 62 ruling 14): what cannot change — the level, where it applies, the
 * internal name, the state — and "Custom attributes ↗" back to the list at that level; a shared definition's note on
 * a second line.
 */
export function AttributeBand({ view }: { view: AttributeDefinitionView }) {
  const tone = view.isActive ? 'info' : 'neutral';
  const exit = (
    <Link to={attributesListOf(view.entityType)} className={MAIN_EXIT}>
      Custom attributes
      <ExitGlyph />
    </Link>
  );
  const facts = (
    <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <span className="font-medium">{labelOf(ATTRIBUTE_ENTITY_LABELS, view.entityType)}</span>
      <span>Applies to: {labelOf(ATTRIBUTE_SCOPE_LABELS, view.scope)}</span>
      <span className="font-mono text-muted-foreground">{view.name}</span>
      <StatusBadge tone={tone} icon={toneIcon(tone)}>
        {view.isActive ? 'In use' : 'Hidden'}
      </StatusBadge>
    </div>
  );
  return (
    <PageBand label="Attribute" end={exit} testId="attribute-band" second={view.editable ? undefined : { label: 'Shared attribute', summary: SHARED_NOTE, content: null, note: <p className="text-sm text-muted-foreground">{SHARED_NOTE}</p> }}>
      {facts}
    </PageBand>
  );
}
