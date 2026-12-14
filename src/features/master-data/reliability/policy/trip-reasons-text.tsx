import type { ReactNode } from 'react';

/** "CODE · Name" per trip reason, one per line past three (page 51 ruling 19); "None" when empty. */
export function TripReasonsText({ codes, names }: { codes: readonly string[]; names: (code: string) => string }): ReactNode {
  if (codes.length === 0) return <>None</>;
  if (codes.length <= 3) return <>{codes.map(names).join(' · ')}</>;
  return (
    <ul className="space-y-0.5">
      {codes.map((code) => (
        <li key={code}>{names(code)}</li>
      ))}
    </ul>
  );
}
