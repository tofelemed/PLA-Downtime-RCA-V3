import { Link, useNavigate } from 'react-router-dom';
import { useCodeList } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { usePlantDates } from '../hooks/use-plant-dates';
import { CODES_LIST_LABEL, codePagePath, libraryListPath } from '../model/codes-save-result';
import { CodeStatusBadge } from './code-status-badge';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface CodeBandProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
}

const codeLabel = (code: Pick<CodeDetailView, 'code' | 'name'>) => codeNameLabel(code);

/**
 * The code page's object band (page 50 ruling 16): the code's search field first, over the library's active codes the
 * page's lookup already loads (choosing one opens its page), then its status, version and — retired — the end of its
 * validity; "Code libraries ↗" at the far end, back to the list with `?library=`. Below 640 px one summary button.
 */
export function CodeBand({ library, code }: CodeBandProps) {
  const navigate = useNavigate();
  const dates = usePlantDates();
  const lookup = useCodeList(library, {});
  const options = lookup.items.filter((entry) => entry.active).map((entry) => ({ value: entry.id, label: codeLabel(entry) }));
  const end = (
    <Link to={libraryListPath(library)} className="text-sm font-medium text-primary hover:underline" data-testid="code-list-link">
      {CODES_LIST_LABEL}
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Code" summary={`${codeLabel(code)} · ${code.active ? 'Active' : 'Retired'}`} end={end} testId="code-band">
      <ObjectSearchSelect
        mode="single"
        label="Code"
        allLabel={codeLabel(code)}
        options={options}
        selected={[code.id]}
        onChange={(next) => next[0] && navigate(codePagePath(library, next[0]))}
        testId="code-band-select"
      />
      <div className="flex min-h-9 flex-wrap items-center gap-2 text-sm">
        <CodeStatusBadge active={code.active} />
        <span>Version {code.version}</span>
        {code.effectiveTo && <span className="text-muted-foreground">Valid until {dates.shortDateTime(code.effectiveTo)}</span>}
      </div>
    </PageBand>
  );
}
