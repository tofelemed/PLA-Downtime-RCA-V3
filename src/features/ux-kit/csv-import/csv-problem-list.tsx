import type { CsvRowProblem } from './csv-import-model';
import { useNumberFormat } from '../use-number-format';

/** The row problems of a check or a refused import, one per line ("Line 3: …"). */
export function CsvProblemList({ problems, label }: { problems: readonly CsvRowProblem[]; label: string }) {
  const { number } = useNumberFormat();
  if (problems.length === 0) return null;
  return (
    <ul className="list-disc pl-5 text-sm text-destructive" aria-label="Row problems">
      {problems.map((p) => <li key={`${p.line}-${p.message}`}>{label} {number(p.line)}: {p.message}</li>)}
    </ul>
  );
}
