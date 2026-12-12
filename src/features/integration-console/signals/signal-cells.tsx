import { Link } from 'react-router-dom';
import type { SignalView } from '@/api/v2/types/integration-mappings';
import { Button } from '@/features/ux-kit/controls/button';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { historianPath } from '../paths';
import type { SignalColumnContext } from './signal-columns';

export function SignalNameLink({ signal }: { signal: SignalView }) {
  return (
    <Link to={historianPath([signal.id])} className="font-medium underline-offset-2 hover:underline" data-testid="signal-trend-link">
      {signal.name}
      <ExitGlyph />
    </Link>
  );
}

export function PreviewButton({ signal, context }: { signal: SignalView; context: SignalColumnContext }) {
  const chosen = signal.id === context.selectedId;
  return (
    <Button variant={chosen ? 'secondary' : 'outline'} className="whitespace-nowrap" aria-pressed={chosen} aria-label={`Preview ${signal.name}`} onClick={() => context.onSelect(signal)}>
      {context.allowBackfill ? 'Preview / backfill' : 'Preview'}
    </Button>
  );
}
