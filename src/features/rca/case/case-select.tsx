import { useLocation, useNavigate } from 'react-router-dom';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { sectionOf, subPathOf } from '../model/case-sections';
import { useCaseOptions } from './use-case-options';

export interface CaseSelectProps {
  caseId: string;
  /** the open investigation's title; null while it loads or when it cannot be read */
  title: string | null;
}

/**
 * The band's investigation field (page 19 ruling 2): the open investigation's title (a long one ends in "…", the whole
 * title its tooltip and placeholder), a server search over the plant's investigations. Choosing opens the same tab of
 * the chosen one and keeps the navigation state (the list's query for the exit). No ‹ › steppers.
 */
export function CaseSelect({ caseId, title }: CaseSelectProps) {
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const { options, load, search } = useCaseOptions();
  const choose = (next: string[]) => {
    const id = next[0];
    if (!id || id === caseId) return;
    const section = sectionOf(subPathOf(pathname, `/rca/${caseId}`));
    navigate(`/rca/${encodeURIComponent(id)}${section.path}`, { state });
  };
  return (
    <div className="min-w-0 max-w-full flex-1 sm:flex-none" onFocus={load} onPointerDown={load}>
      <ObjectSearchSelect
        mode="single"
        label="Investigation"
        allLabel={title ?? 'Investigation'}
        selectedLabel={title ?? undefined}
        widthClass="w-full sm:w-[32rem]"
        options={options}
        selected={[caseId]}
        onChange={choose}
        onQueryChange={search}
        testId="case-select"
      />
    </div>
  );
}
