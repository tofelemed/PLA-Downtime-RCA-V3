import { codeRepeatsName } from './code-name';

/** codeNameLabel with the code muted: the name, then "· code" in the secondary text colour (none when it repeats). */
export function CodeNameText({ record }: { record: { code: string; name: string } }) {
  if (codeRepeatsName(record)) return <>{record.name}</>;
  return (
    <>
      {record.name}
      <span className="text-muted-foreground"> · {record.code}</span>
    </>
  );
}
